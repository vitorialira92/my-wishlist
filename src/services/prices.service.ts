import 'server-only'
import { getDb } from '@/lib/supabase'
import { fromDbError } from '@/lib/errors'
import type { PriceHistoryEntry } from '@/types/domain'
import { num } from './mappers'

/** Registra um preço informado manualmente no histórico do link. */
export async function recordPrice(linkId: string, price: number | null): Promise<void> {
  if (price === null) return
  const { error } = await getDb().from('price_history').insert({ link_id: linkId, price })
  if (error) console.error('[prices] falha ao registrar histórico', error.message)
}

export async function getPriceHistory(productId: string): Promise<PriceHistoryEntry[]> {
  const { data: links, error: e1 } = await getDb().from('product_links').select('id').eq('product_id', productId)
  if (e1) throw fromDbError(e1)
  const ids = (links as { id: string }[]).map((l) => l.id)
  if (ids.length === 0) return []
  const { data, error } = await getDb()
    .from('price_history')
    .select('id, link_id, price, recorded_at')
    .in('link_id', ids)
    .order('recorded_at', { ascending: false })
    .limit(200)
  if (error) throw fromDbError(error)
  return (data as { id: string; link_id: string; price: number | string; recorded_at: string }[]).map((r) => ({
    id: r.id,
    linkId: r.link_id,
    price: num(r.price) ?? 0,
    recordedAt: r.recorded_at,
  }))
}
