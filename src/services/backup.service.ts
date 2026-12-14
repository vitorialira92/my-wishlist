import 'server-only'
import { getDb } from '@/lib/supabase'
import { AppError, fromDbError } from '@/lib/errors'
import { toCsv } from '@/lib/csv'
import { normalizeText } from '@/lib/filters'
import { buildImportPreview, type ImportPreview } from '@/lib/import-preview'
import { detectStoreFromUrl, storeName } from '@/lib/stores'
import { listCategories } from './catalog.service'
import { listProducts } from './products.service'
import { listBuyers } from './buyers.service'
import { listReservations } from './reservations.service'
import { listPrivateLists } from './lists.service'
import { logAudit } from './audit.service'

export type ExportKind = 'products' | 'buyers' | 'purchases' | 'links' | 'backup'

export async function buildExport(kind: ExportKind): Promise<{ filename: string; contentType: string; body: string }> {
  const stamp = new Date().toISOString().slice(0, 10)
  switch (kind) {
    case 'products': {
      const [products, categories, lists] = await Promise.all([listProducts(), listCategories(), listPrivateLists()])
      const cat = new Map(categories.map((c) => [c.id, c.name]))
      const listName = new Map(lists.map((l) => [l.id, l.name]))
      const sub = new Map(categories.flatMap((c) => c.subcategories.map((s) => [s.id, s.name] as const)))
      const body = toCsv(products, [
        { header: 'id', value: (p) => p.id },
        { header: 'nome', value: (p) => p.name },
        { header: 'lista', value: (p) => (p.listId ? listName.get(p.listId) : '') },
        { header: 'descricao', value: (p) => p.description },
        { header: 'categoria', value: (p) => (p.categoryId ? cat.get(p.categoryId) : '') },
        { header: 'subcategoria', value: (p) => (p.subcategoryId ? sub.get(p.subcategoryId) : '') },
        { header: 'imagem', value: (p) => p.imageUrl },
        { header: 'preco_referencia', value: (p) => p.referencePrice },
        { header: 'status', value: (p) => p.status },
        { header: 'comprado', value: (p) => (p.reservedAt ? 'sim' : 'nao') },
        { header: 'links', value: (p) => p.links.map((l) => l.url).join(' | ') },
        { header: 'criado_em', value: (p) => p.createdAt },
        { header: 'atualizado_em', value: (p) => p.updatedAt },
      ])
      return { filename: `wishlist-produtos-${stamp}.csv`, contentType: 'text/csv; charset=utf-8', body }
    }
    case 'buyers': {
      const buyers = await listBuyers()
      const body = toCsv(buyers, [
        { header: 'nome', value: (b) => b.name },
        { header: 'codigo_final', value: (b) => `••••${b.codeHint}` },
        { header: 'ativo', value: (b) => (b.isActive ? 'sim' : 'nao') },
        { header: 'presentes_comprados', value: (b) => b.purchases },
        { header: 'observacoes', value: (b) => b.notes },
        { header: 'cadastrado_em', value: (b) => b.createdAt },
      ])
      return { filename: `wishlist-compradores-${stamp}.csv`, contentType: 'text/csv; charset=utf-8', body }
    }
    case 'purchases': {
      const list = await listReservations(true)
      const body = toCsv(list, [
        { header: 'produto', value: (r) => r.productName },
        { header: 'comprador', value: (r) => r.buyerName },
        { header: 'comprado_em', value: (r) => r.createdAt },
        { header: 'situacao', value: (r) => (r.releasedAt ? 'liberada' : 'ativa') },
        { header: 'liberada_em', value: (r) => r.releasedAt },
        { header: 'motivo_liberacao', value: (r) => r.releasedReason },
        { header: 'links', value: (r) => r.links.map((l) => l.url).join(' | ') },
      ])
      return { filename: `wishlist-compras-${stamp}.csv`, contentType: 'text/csv; charset=utf-8', body }
    }
    case 'links': {
      const products = await listProducts()
      const rows = products.flatMap((p) => p.links.map((l) => ({ p, l })))
      const body = toCsv(rows, [
        { header: 'produto', value: (r) => r.p.name },
        { header: 'loja', value: (r) => storeName(r.l.store) },
        { header: 'url', value: (r) => r.l.url },
        { header: 'preco_atual', value: (r) => r.l.currentPrice },
        { header: 'preco_anterior', value: (r) => r.l.previousPrice },
        { header: 'esgotado', value: (r) => (r.l.availability === 'out_of_stock' ? 'sim' : 'nao') },
        { header: 'preco_atualizado_em', value: (r) => r.l.priceUpdatedAt },
      ])
      return { filename: `wishlist-links-precos-${stamp}.csv`, contentType: 'text/csv; charset=utf-8', body }
    }
    case 'backup': {
      const db = getDb()
      const tables = [
        'settings',
        'delivery_address',
        'lists',
        'categories',
        'subcategories',
        'products',
        'product_links',
        'price_history',
        'buyers',
        'reservations',
        'audit_logs',
      ] as const
      const dump: Record<string, unknown> = {
        format: 'my-wishlist-backup',
        version: 1,
        exportedAt: new Date().toISOString(),
        note: 'Códigos de compradores aparecem apenas como hash e cifrados (exigem CODE_ENCRYPTION_KEY). Senhas das listas privadas aparecem só como hash.',
      }
      for (const t of tables) {
        const { data, error } = await db.from(t).select('*').limit(10000)
        if (error) throw fromDbError(error)
        dump[t] = data
      }
      return {
        filename: `wishlist-backup-${stamp}.json`,
        contentType: 'application/json; charset=utf-8',
        body: JSON.stringify(dump, null, 2),
      }
    }
  }
}

export async function previewProductImport(csvText: string): Promise<ImportPreview> {
  const [products, categories, lists] = await Promise.all([listProducts(), listCategories(), listPrivateLists()])
  return buildImportPreview(
    csvText,
    products.map((p) => ({ id: p.id, name: p.name, listId: p.listId })),
    categories,
    lists,
  )
}

export async function applyProductImport(
  csvText: string,
  mode: 'skip_duplicates' | 'update_duplicates',
): Promise<{ created: number; updated: number; skipped: number }> {
  const preview = await previewProductImport(csvText)
  if (preview.fileErrors.length > 0) throw new AppError('VALIDATION', preview.fileErrors.join(' '))
  if (preview.summary.invalid > 0) {
    throw new AppError('VALIDATION', 'Corrija as linhas com erro antes de importar.')
  }
  const db = getDb()
  const categories = await listCategories()
  const catIds = new Map(categories.map((c) => [normalizeText(c.name), c.id]))
  const subIds = new Map<string, string>(
    categories.flatMap((c) => c.subcategories.map((s) => [`${c.id}:${normalizeText(s.name)}`, s.id] as const)),
  )

  async function ensureCategory(name: string): Promise<string> {
    const key = normalizeText(name)
    const found = catIds.get(key)
    if (found) return found
    const { data, error } = await db.from('categories').insert({ name, position: catIds.size + 1 }).select('id').single()
    if (error) throw fromDbError(error)
    catIds.set(key, data.id as string)
    return data.id as string
  }
  async function ensureSubcategory(categoryId: string, name: string): Promise<string> {
    const key = `${categoryId}:${normalizeText(name)}`
    const found = subIds.get(key)
    if (found) return found
    const { data, error } = await db.from('subcategories').insert({ category_id: categoryId, name }).select('id').single()
    if (error) throw fromDbError(error)
    subIds.set(key, data.id as string)
    return data.id as string
  }

  const { data: maxRow } = await db.from('products').select('position').order('position', { ascending: false }).limit(1)
  let position = ((maxRow as { position: number }[] | null)?.[0]?.position ?? 0) + 1
  let created = 0
  let updated = 0
  let skipped = 0

  for (const row of preview.rows) {
    const d = row.data
    if (!d) continue
    if (row.duplicateOf && mode === 'skip_duplicates') {
      skipped++
      continue
    }
    const categoryId = d.category ? await ensureCategory(d.category) : null
    const subcategoryId = categoryId && d.subcategory ? await ensureSubcategory(categoryId, d.subcategory) : null
    const columns = {
      list_id: row.listId,
      name: d.name,
      description: d.description,
      image_url: d.image_url,
      category_id: categoryId,
      subcategory_id: subcategoryId,
      reference_price: d.reference_price,
      status: d.status,
    }
    let productId: string
    if (row.duplicateOf) {
      const { error } = await db.from('products').update(columns).eq('id', row.duplicateOf)
      if (error) throw fromDbError(error)
      productId = row.duplicateOf
      updated++
    } else {
      const { data, error } = await db.from('products').insert({ ...columns, position: position++ }).select('id').single()
      if (error) throw fromDbError(error)
      productId = data.id as string
      created++
    }
    if (d.links.length) {
      // adiciona apenas links novos; nunca remove links existentes
      const { error } = await db.from('product_links').upsert(
        d.links.map((url, i) => ({
          product_id: productId,
          url,
          store: detectStoreFromUrl(url),
          position: i,
        })),
        { onConflict: 'product_id,url', ignoreDuplicates: true },
      )
      if (error) throw fromDbError(error)
    }
  }
  await logAudit('import.products', { type: 'import' }, { created, updated, skipped, mode })
  return { created, updated, skipped }
}
