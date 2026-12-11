'use server'

import { z } from 'zod'
import { categoryInputSchema, deleteCategorySchema, subcategoryInputSchema } from '@/schemas'
import {
  createCategory,
  createSubcategory,
  deleteCategory,
  deleteSubcategory,
  listCategories,
  renameCategory,
  renameSubcategory,
  reorderCategories,
  reorderSubcategories,
} from '@/services/catalog.service'
import { parseInput, runAdmin } from './run'

const id = z.uuid()
const direction = z.enum(['up', 'down'])

function moved(ids: string[], target: string, dir: 'up' | 'down'): string[] {
  const i = ids.indexOf(target)
  const j = dir === 'up' ? i - 1 : i + 1
  if (i < 0 || j < 0 || j >= ids.length) return ids
  const copy = [...ids]
  ;[copy[i], copy[j]] = [copy[j] as string, copy[i] as string]
  return copy
}

export async function createCategoryAction(name: string) {
  return runAdmin(async () => {
    await createCategory(parseInput(categoryInputSchema, { name }).name)
  }, 'Categoria criada.')
}

export async function renameCategoryAction(categoryId: string, name: string) {
  return runAdmin(() => renameCategory(parseInput(id, categoryId), parseInput(categoryInputSchema, { name }).name), 'Categoria renomeada.')
}

export async function deleteCategoryAction(categoryId: string, reassignTo: string | null) {
  return runAdmin(async () => {
    const data = parseInput(deleteCategorySchema, { categoryId, reassignTo })
    return { moved: await deleteCategory(data.categoryId, data.reassignTo) }
  }, 'Categoria excluída.')
}

export async function moveCategoryAction(categoryId: string, dir: 'up' | 'down') {
  return runAdmin(async () => {
    const cats = await listCategories()
    await reorderCategories(moved(cats.map((c) => c.id), parseInput(id, categoryId), parseInput(direction, dir)))
  })
}

export async function createSubcategoryAction(categoryId: string, name: string) {
  return runAdmin(async () => {
    const data = parseInput(subcategoryInputSchema, { categoryId, name })
    await createSubcategory(data.categoryId, data.name)
  }, 'Subcategoria criada.')
}

export async function renameSubcategoryAction(subcategoryId: string, name: string) {
  return runAdmin(
    () => renameSubcategory(parseInput(id, subcategoryId), parseInput(categoryInputSchema, { name }).name),
    'Subcategoria renomeada.',
  )
}

export async function deleteSubcategoryAction(subcategoryId: string) {
  return runAdmin(() => deleteSubcategory(parseInput(id, subcategoryId)), 'Subcategoria excluída.')
}

export async function moveSubcategoryAction(subcategoryId: string, dir: 'up' | 'down') {
  return runAdmin(async () => {
    const cats = await listCategories()
    const parent = cats.find((c) => c.subcategories.some((s) => s.id === subcategoryId))
    if (!parent) return
    await reorderSubcategories(moved(parent.subcategories.map((s) => s.id), parseInput(id, subcategoryId), parseInput(direction, dir)))
  })
}
