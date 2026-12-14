import 'server-only'
import { getDb } from '@/lib/supabase'
import { AppError, fromDbError } from '@/lib/errors'
import { detectStoreFromUrl } from '@/lib/stores'
import type { Product } from '@/types/domain'
import type { LinkInput, ProductInput } from '@/schemas'
import { mapProduct, PRODUCT_SELECT, type ProductRow } from './mappers'
import { recordPrice } from './prices.service'
import { logAudit } from './audit.service'

/**
 * Lista produtos. Sem argumento: todos (painel). Com `listId: null`: só a
 * lista principal. Com um id: só aquela lista privada.
 */
export async function listProducts(scope?: { listId: string | null }): Promise<Product[]> {
  let query = getDb().from('products').select(PRODUCT_SELECT)
  if (scope) query = scope.listId === null ? query.is('list_id', null) : query.eq('list_id', scope.listId)
  const { data, error } = await query.order('position').order('created_at')
  if (error) throw fromDbError(error)
  return (data as ProductRow[]).map(mapProduct)
}

export async function getProduct(id: string): Promise<Product | null> {
  const { data, error } = await getDb().from('products').select(PRODUCT_SELECT).eq('id', id).maybeSingle()
  if (error) throw fromDbError(error)
  return data ? mapProduct(data as ProductRow) : null
}

async function nextProductPosition(): Promise<number> {
  const { data } = await getDb().from('products').select('position').order('position', { ascending: false }).limit(1)
  return ((data as { position: number }[] | null)?.[0]?.position ?? 0) + 1
}

function productColumns(input: ProductInput) {
  return {
    list_id: input.listId,
    name: input.name,
    description: input.description,
    image_url: input.imageUrl,
    category_id: input.categoryId,
    subcategory_id: input.categoryId ? input.subcategoryId : null,
    reference_price: input.referencePrice,
    status: input.status,
  }
}

function newLinkRow(productId: string, link: LinkInput, position: number) {
  return {
    product_id: productId,
    store: link.store && link.store !== 'other' ? link.store : detectStoreFromUrl(link.url),
    url: link.url,
    current_price: link.currentPrice,
    previous_price: link.previousPrice,
    availability: link.outOfStock ? ('out_of_stock' as const) : ('unknown' as const),
    price_updated_at: link.currentPrice !== null ? new Date().toISOString() : null,
    position,
  }
}

function assertUniqueUrls(links: LinkInput[]): void {
  const seen = new Set<string>()
  for (const l of links) {
    if (seen.has(l.url)) throw new AppError('VALIDATION', 'Há links repetidos neste produto.')
    seen.add(l.url)
  }
}

export async function createProduct(input: ProductInput): Promise<string> {
  assertUniqueUrls(input.links)
  const db = getDb()
  const { data, error } = await db
    .from('products')
    .insert({ ...productColumns(input), position: await nextProductPosition() })
    .select('id')
    .single()
  if (error) throw fromDbError(error)
  const productId = data.id as string

  if (input.links.length > 0) {
    const rows = input.links.map((l, i) => newLinkRow(productId, l, i))
    const { data: inserted, error: linkError } = await db.from('product_links').insert(rows).select('id, current_price')
    if (linkError) {
      await db.from('products').delete().eq('id', productId)
      throw fromDbError(linkError)
    }
    const history = (inserted as { id: string; current_price: number | null }[])
      .filter((r) => r.current_price !== null)
      .map((r) => ({ link_id: r.id, price: r.current_price }))
    if (history.length) await db.from('price_history').insert(history)
  }
  await logAudit('product.created', { type: 'product', id: productId }, { name: input.name })
  return productId
}

export async function updateProduct(id: string, input: ProductInput): Promise<void> {
  assertUniqueUrls(input.links)
  const existing = await getProduct(id)
  if (!existing) throw new AppError('NOT_FOUND', 'Produto não encontrado.')
  const db = getDb()

  const { error } = await db.from('products').update(productColumns(input)).eq('id', id)
  if (error) throw fromDbError(error)

  const keepIds = new Set(input.links.map((l) => l.id).filter((v): v is string => Boolean(v)))
  const toDelete = existing.links.filter((l) => !keepIds.has(l.id)).map((l) => l.id)
  if (toDelete.length) {
    const { error: delError } = await db.from('product_links').delete().in('id', toDelete)
    if (delError) throw fromDbError(delError)
  }

  for (const [index, link] of input.links.entries()) {
    const current = link.id ? existing.links.find((l) => l.id === link.id) : undefined
    if (!current) {
      const row = newLinkRow(id, link, index)
      const { data, error: insError } = await db.from('product_links').insert(row).select('id').single()
      if (insError) throw fromDbError(insError)
      await recordPrice(data.id as string, row.current_price)
      continue
    }
    const patch: Record<string, unknown> = {
      position: index,
      availability: link.outOfStock ? 'out_of_stock' : current.availability === 'out_of_stock' ? 'unknown' : current.availability,
    }
    if (current.url !== link.url) {
      patch.url = link.url
      patch.store = link.store && link.store !== 'other' ? link.store : detectStoreFromUrl(link.url)
    } else if (link.store && link.store !== current.store) {
      patch.store = link.store
    }
    if (link.currentPrice !== current.currentPrice || link.previousPrice !== current.previousPrice) {
      patch.current_price = link.currentPrice
      patch.previous_price = link.previousPrice
      patch.price_updated_at = new Date().toISOString()
      if (link.currentPrice !== current.currentPrice) await recordPrice(current.id, link.currentPrice)
    }
    const { error: upError } = await db.from('product_links').update(patch).eq('id', current.id)
    if (upError) throw fromDbError(upError)
  }
  await logAudit('product.updated', { type: 'product', id }, { name: input.name })
}

export async function deleteProduct(id: string): Promise<void> {
  const product = await getProduct(id)
  if (!product) throw new AppError('NOT_FOUND', 'Produto não encontrado.')
  const { error } = await getDb().from('products').delete().eq('id', id)
  if (error) throw fromDbError(error)
  await logAudit('product.deleted', { type: 'product', id }, { name: product.name, wasReserved: Boolean(product.reservedAt) })
}

export async function duplicateProduct(id: string): Promise<string> {
  const p = await getProduct(id)
  if (!p) throw new AppError('NOT_FOUND', 'Produto não encontrado.')
  const db = getDb()
  const { data, error } = await db
    .from('products')
    .insert({
      list_id: p.listId,
      name: `${p.name} (cópia)`.slice(0, 160),
      description: p.description,
      image_url: p.imageUrl,
      category_id: p.categoryId,
      subcategory_id: p.subcategoryId,
      reference_price: p.referencePrice,
      status: p.status,
      position: await nextProductPosition(),
    })
    .select('id')
    .single()
  if (error) throw fromDbError(error)
  const newId = data.id as string
  if (p.links.length) {
    const { error: linkError } = await db.from('product_links').insert(
      p.links.map((l) => ({
        product_id: newId,
        store: l.store,
        url: l.url,
        current_price: l.currentPrice,
        previous_price: l.previousPrice,
        availability: l.availability,
        price_updated_at: l.priceUpdatedAt,
        position: l.position,
      })),
    )
    if (linkError) throw fromDbError(linkError)
  }
  await logAudit('product.duplicated', { type: 'product', id: newId }, { from: id })
  return newId
}

/** Reordena dentro da lista do produto; as outras listas não são afetadas. */
export async function moveProduct(id: string, direction: 'up' | 'down' | 'top' | 'bottom'): Promise<void> {
  const product = await getProduct(id)
  if (!product) throw new AppError('NOT_FOUND', 'Produto não encontrado.')
  let query = getDb().from('products').select('id')
  query = product.listId === null ? query.is('list_id', null) : query.eq('list_id', product.listId)
  const { data, error } = await query.order('position').order('created_at')
  if (error) throw fromDbError(error)
  const ids = (data as { id: string }[]).map((r) => r.id)
  const index = ids.indexOf(id)
  if (index < 0) throw new AppError('NOT_FOUND', 'Produto não encontrado.')
  ids.splice(index, 1)
  const target =
    direction === 'top' ? 0 : direction === 'bottom' ? ids.length : direction === 'up' ? Math.max(0, index - 1) : Math.min(ids.length, index + 1)
  ids.splice(target, 0, id)
  const { error: rpcError } = await getDb().rpc('reorder_products', { p_ids: ids })
  if (rpcError) throw fromDbError(rpcError)
}

export async function setProductStatus(id: string, status: 'available' | 'unavailable'): Promise<void> {
  const { error } = await getDb().from('products').update({ status }).eq('id', id)
  if (error) throw fromDbError(error)
  await logAudit('product.status', { type: 'product', id }, { status })
}
