import 'server-only'
import { AppError, fromDbError } from '@/lib/errors'
import { hashBuyerCode, hashForKey, isWellFormedBuyerCode, normalizeBuyerCode } from '@/lib/crypto'
import { assertNotLocked, POLICIES, registerFailure, type Limited, type RateLimitStore } from '@/lib/rate-limit'
import type { DeliveryAddress, ReservationRecord, StoreId } from '@/types/domain'
import { getDb } from '@/lib/supabase'
import { getServerEnv } from '@/lib/env'
import { findBuyerByCodeHash } from './buyers.service'
import { getAddress } from './settings.service'

export interface BuyerIdentity {
  id: string
  name: string
  isActive: boolean
}

/** Dependências injetáveis para permitir testes das regras sem banco real. */
export interface ReservationDeps {
  rateLimit: RateLimitStore
  findBuyerByCodeHash(hash: string): Promise<BuyerIdentity | null>
  reserveProduct(productId: string, buyerId: string): Promise<{ reservationId: string; reservedAt: string }>
  getAddress(): Promise<DeliveryAddress>
  secretKey: string
}

function limitsFor(ip: string, key: string): Limited[] {
  return [
    { key: `buyer:ip:${hashForKey(ip, key)}`, policy: POLICIES.buyerPerIp },
    { key: 'buyer:global', policy: POLICIES.buyerGlobal },
  ]
}

/**
 * Valida o código de comprador no servidor com proteção contra força bruta.
 * Erros de código contam como tentativa falha; códigos desativados também.
 */
export async function authenticateBuyer(deps: ReservationDeps, rawCode: string, ip: string): Promise<BuyerIdentity> {
  const limits = limitsFor(ip, deps.secretKey)
  await assertNotLocked(deps.rateLimit, limits)

  const code = normalizeBuyerCode(rawCode)
  const buyer = isWellFormedBuyerCode(code) ? await deps.findBuyerByCodeHash(hashBuyerCode(code, deps.secretKey)) : null

  if (!buyer || !buyer.isActive) {
    const wait = await registerFailure(deps.rateLimit, limits)
    if (wait > 0) {
      throw new AppError('RATE_LIMITED', 'Muitas tentativas incorretas. Aguarde alguns minutos e tente novamente.', {
        retryAfter: wait,
      })
    }
    if (buyer && !buyer.isActive) {
      throw new AppError('FORBIDDEN', 'Este código está desativado. Fale com a dona da lista.')
    }
    throw new AppError('UNAUTHORIZED', 'Código não reconhecido. Confira e tente novamente.')
  }
  return buyer
}

export interface ReserveOutcome {
  reservationId: string
  reservedAt: string
  buyerFirstName: string
  address: DeliveryAddress
}

export async function reserveWithCode(
  deps: ReservationDeps,
  input: { productId: string; code: string; ip: string },
): Promise<ReserveOutcome> {
  const buyer = await authenticateBuyer(deps, input.code, input.ip)
  const { reservationId, reservedAt } = await deps.reserveProduct(input.productId, buyer.id)
  const address = await deps.getAddress()
  return { reservationId, reservedAt, buyerFirstName: buyer.name.split(/\s+/)[0] ?? buyer.name, address }
}

// ---------------------------------------------------------------------
// Implementação concreta com Supabase
// ---------------------------------------------------------------------

export const supabaseRateLimitStore: RateLimitStore = {
  async status(key) {
    const { data, error } = await getDb().rpc('rate_limit_status', { p_key: key })
    if (error) throw fromDbError(error)
    return Number(data ?? 0)
  },
  async fail(key, policy) {
    const { data, error } = await getDb().rpc('rate_limit_fail', {
      p_key: key,
      p_max: policy.max,
      p_window_seconds: policy.windowSeconds,
      p_lock_seconds: policy.lockSeconds,
    })
    if (error) throw fromDbError(error)
    return Number(data ?? 0)
  },
}

export function defaultReservationDeps(): ReservationDeps {
  return {
    rateLimit: supabaseRateLimitStore,
    findBuyerByCodeHash,
    async reserveProduct(productId, buyerId) {
      const { data, error } = await getDb().rpc('reserve_product', { p_product_id: productId, p_buyer_id: buyerId })
      if (error) throw fromDbError(error)
      const row = (Array.isArray(data) ? data[0] : data) as { reservation_id: string; reserved_at: string } | undefined
      if (!row) throw new AppError('INTERNAL', 'A reserva não foi confirmada pelo banco.')
      return { reservationId: row.reservation_id, reservedAt: row.reserved_at }
    },
    getAddress,
    secretKey: getServerEnv().CODE_ENCRYPTION_KEY,
  }
}

interface ReservationRow {
  id: string
  product_id: string
  buyer_id: string
  created_at: string
  released_at: string | null
  released_reason: string | null
  products: {
    name: string
    image_url: string | null
    lists: { name: string } | null
    product_links: { store: StoreId; url: string }[]
  } | null
  buyers: { name: string } | null
}

export async function listReservations(includeReleased = true): Promise<ReservationRecord[]> {
  let q = getDb()
    .from('reservations')
    .select(
      'id, product_id, buyer_id, created_at, released_at, released_reason, products(name, image_url, lists(name), product_links(store, url)), buyers(name)',
    )
    .order('created_at', { ascending: false })
    .limit(500)
  if (!includeReleased) q = q.is('released_at', null)
  const { data, error } = await q
  if (error) throw fromDbError(error)
  return (data as unknown as ReservationRow[]).map((r) => ({
    id: r.id,
    productId: r.product_id,
    productName: r.products?.name ?? 'Produto removido',
    productImageUrl: r.products?.image_url ?? null,
    listName: r.products?.lists?.name ?? null,
    buyerId: r.buyer_id,
    buyerName: r.buyers?.name ?? '—',
    createdAt: r.created_at,
    releasedAt: r.released_at,
    releasedReason: r.released_reason,
    links: r.products?.product_links ?? [],
  }))
}

export async function releaseReservation(reservationId: string, reason: string | null): Promise<void> {
  const { error } = await getDb().rpc('release_reservation', {
    p_reservation_id: reservationId,
    p_reason: reason ?? '',
  })
  if (error) throw fromDbError(error)
}
