import 'server-only'
import { getDb } from '@/lib/supabase'
import { AppError, fromDbError } from '@/lib/errors'
import type { Category } from '@/types/domain'
import { mapCategory, type CategoryRow } from './mappers'
import { logAudit } from './audit.service'

export async function listCategories(): Promise<Category[]> {
  const { data, error } = await getDb()
    .from('categories')
    .select('id, name, position, subcategories(id, category_id, name, position)')
    .order('position')
    .order('name')
  if (error) throw fromDbError(error)
  return (data as CategoryRow[]).map(mapCategory)
}

export async function productCountByCategory(): Promise<Map<string, number>> {
  const { data, error } = await getDb().from('products').select('category_id')
  if (error) throw fromDbError(error)
  const counts = new Map<string, number>()
  for (const row of data as { category_id: string | null }[]) {
    const key = row.category_id ?? 'none'
    counts.set(key, (counts.get(key) ?? 0) + 1)
  }
  return counts
}

async function nextPosition(table: 'categories' | 'subcategories', categoryId?: string): Promise<number> {
  let q = getDb().from(table).select('position').order('position', { ascending: false }).limit(1)
  if (categoryId) q = q.eq('category_id', categoryId)
  const { data } = await q
  const top = (data as { position: number }[] | null)?.[0]?.position ?? 0
  return top + 1
}

export async function createCategory(name: string): Promise<string> {
  const { data, error } = await getDb()
    .from('categories')
    .insert({ name, position: await nextPosition('categories') })
    .select('id')
    .single()
  if (error) throw error.code === '23505' ? new AppError('CONFLICT', 'Já existe uma categoria com esse nome.') : fromDbError(error)
  await logAudit('category.created', { type: 'category', id: data.id as string }, { name })
  return data.id as string
}

export async function renameCategory(id: string, name: string): Promise<void> {
  const { error } = await getDb().from('categories').update({ name }).eq('id', id)
  if (error) throw error.code === '23505' ? new AppError('CONFLICT', 'Já existe uma categoria com esse nome.') : fromDbError(error)
}

export async function deleteCategory(id: string, reassignTo: string | null): Promise<number> {
  const { data, error } = await getDb().rpc('delete_category', { p_category_id: id, p_reassign_to: reassignTo })
  if (error) throw fromDbError(error)
  return Number(data ?? 0)
}

export async function reorderCategories(ids: string[]): Promise<void> {
  const { error } = await getDb().rpc('reorder_categories', { p_ids: ids })
  if (error) throw fromDbError(error)
}

export async function createSubcategory(categoryId: string, name: string): Promise<void> {
  const { error } = await getDb()
    .from('subcategories')
    .insert({ category_id: categoryId, name, position: await nextPosition('subcategories', categoryId) })
  if (error) throw error.code === '23505' ? new AppError('CONFLICT', 'Essa subcategoria já existe.') : fromDbError(error)
}

export async function renameSubcategory(id: string, name: string): Promise<void> {
  const { error } = await getDb().from('subcategories').update({ name }).eq('id', id)
  if (error) throw error.code === '23505' ? new AppError('CONFLICT', 'Essa subcategoria já existe.') : fromDbError(error)
}

export async function deleteSubcategory(id: string): Promise<void> {
  // produtos ficam sem subcategoria (FK on delete set null)
  const { error } = await getDb().from('subcategories').delete().eq('id', id)
  if (error) throw fromDbError(error)
  await logAudit('subcategory.deleted', { type: 'subcategory', id })
}

export async function reorderSubcategories(ids: string[]): Promise<void> {
  const { error } = await getDb().rpc('reorder_subcategories', { p_ids: ids })
  if (error) throw fromDbError(error)
}
