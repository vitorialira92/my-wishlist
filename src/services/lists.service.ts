import 'server-only'
import { cookies } from 'next/headers'
import { getDb } from '@/lib/supabase'
import { getServerEnv } from '@/lib/env'
import { AppError, fromDbError } from '@/lib/errors'
import { hashForKey } from '@/lib/crypto'
import { assertNotLocked, registerFailure, type RateLimitPolicy } from '@/lib/rate-limit'
import {
  createListToken,
  generateListSlug,
  hashListPassword,
  listCookieName,
  LIST_SESSION_TTL_SECONDS,
  verifyListPassword,
  verifyListToken,
} from '@/lib/list-access'
import type { PrivateList, PrivateListSummary } from '@/types/domain'
import { supabaseRateLimitStore } from './reservations.service'
import { logAudit } from './audit.service'

interface ListRow {
  id: string
  slug: string
  name: string
  title: string
  subtitle: string
  occasion: string
  intro: string
  is_active: boolean
  password_version: number
  position: number
  created_at: string
  updated_at: string
}

const LIST_COLUMNS =
  'id, slug, name, title, subtitle, occasion, intro, is_active, password_version, position, created_at, updated_at'

function mapList(r: ListRow): PrivateList {
  return {
    id: r.id,
    slug: r.slug,
    name: r.name,
    title: r.title,
    subtitle: r.subtitle,
    occasion: r.occasion,
    intro: r.intro,
    isActive: r.is_active,
    passwordVersion: r.password_version,
    position: r.position,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  }
}

export async function listPrivateLists(): Promise<PrivateListSummary[]> {
  const db = getDb()
  const [{ data, error }, { data: products, error: pError }] = await Promise.all([
    db.from('lists').select(LIST_COLUMNS).order('position').order('created_at'),
    db.from('products').select('list_id, reserved_at').not('list_id', 'is', null),
  ])
  if (error) throw fromDbError(error)
  if (pError) throw fromDbError(pError)
  const counts = new Map<string, { products: number; purchased: number }>()
  for (const p of products as { list_id: string; reserved_at: string | null }[]) {
    const c = counts.get(p.list_id) ?? { products: 0, purchased: 0 }
    c.products++
    if (p.reserved_at) c.purchased++
    counts.set(p.list_id, c)
  }
  return (data as ListRow[]).map((r) => ({ ...mapList(r), ...(counts.get(r.id) ?? { products: 0, purchased: 0 }) }))
}

export async function getListBySlug(slug: string): Promise<PrivateList | null> {
  if (!/^[a-z0-9-]{3,60}$/.test(slug)) return null
  const { data, error } = await getDb().from('lists').select(LIST_COLUMNS).eq('slug', slug).maybeSingle()
  if (error) throw fromDbError(error)
  return data ? mapList(data as ListRow) : null
}

export async function getListById(id: string): Promise<PrivateList | null> {
  const { data, error } = await getDb().from('lists').select(LIST_COLUMNS).eq('id', id).maybeSingle()
  if (error) throw fromDbError(error)
  return data ? mapList(data as ListRow) : null
}

function slugConflict(e: { code?: string } | null): boolean {
  return e?.code === '23505'
}

export interface ListTexts {
  name: string
  title: string
  subtitle: string
  occasion: string
  intro: string
  slug: string | null
}

export async function createPrivateList(input: ListTexts & { password: string }): Promise<{ id: string; slug: string }> {
  const passwordHash = await hashListPassword(input.password)
  const { data: last } = await getDb().from('lists').select('position').order('position', { ascending: false }).limit(1)
  const position = ((last as { position: number }[] | null)?.[0]?.position ?? 0) + 1
  for (let attempt = 0; attempt < 5; attempt++) {
    const slug = input.slug ?? generateListSlug()
    const { data, error } = await getDb()
      .from('lists')
      .insert({
        slug,
        name: input.name,
        title: input.title,
        subtitle: input.subtitle,
        occasion: input.occasion,
        intro: input.intro,
        password_hash: passwordHash,
        position,
      })
      .select('id, slug')
      .single()
    if (!error) {
      await logAudit('list.created', { type: 'list', id: data.id as string }, { name: input.name })
      return { id: data.id as string, slug: data.slug as string }
    }
    if (slugConflict(error)) {
      if (input.slug) throw new AppError('CONFLICT', 'Já existe uma lista com esse endereço. Escolha outro.')
      continue
    }
    throw fromDbError(error)
  }
  throw new AppError('INTERNAL', 'Não foi possível gerar um endereço único. Tente novamente.')
}

export async function updatePrivateList(id: string, input: ListTexts): Promise<void> {
  const patch: Record<string, unknown> = {
    name: input.name,
    title: input.title,
    subtitle: input.subtitle,
    occasion: input.occasion,
    intro: input.intro,
  }
  if (input.slug) patch.slug = input.slug
  const { error } = await getDb().from('lists').update(patch).eq('id', id)
  if (error) {
    if (slugConflict(error)) throw new AppError('CONFLICT', 'Já existe uma lista com esse endereço. Escolha outro.')
    throw fromDbError(error)
  }
  await logAudit('list.updated', { type: 'list', id }, { name: input.name })
}

/** Troca a senha e derruba todos os acessos já liberados com a senha anterior. */
export async function setPrivateListPassword(id: string, password: string): Promise<void> {
  const list = await getListById(id)
  if (!list) throw new AppError('NOT_FOUND', 'Lista não encontrada.')
  const { error } = await getDb()
    .from('lists')
    .update({ password_hash: await hashListPassword(password), password_version: list.passwordVersion + 1 })
    .eq('id', id)
  if (error) throw fromDbError(error)
  await logAudit('list.password_changed', { type: 'list', id }, { name: list.name })
}

export async function setPrivateListActive(id: string, active: boolean): Promise<void> {
  const { error } = await getDb().from('lists').update({ is_active: active }).eq('id', id)
  if (error) throw fromDbError(error)
  await logAudit(active ? 'list.activated' : 'list.deactivated', { type: 'list', id })
}

export async function deletePrivateList(id: string): Promise<void> {
  const { count, error: countError } = await getDb()
    .from('products')
    .select('id', { count: 'exact', head: true })
    .eq('list_id', id)
  if (countError) throw fromDbError(countError)
  if ((count ?? 0) > 0) {
    throw new AppError(
      'CONFLICT',
      `Esta lista tem ${count} produto(s). Mova-os para outra lista (ou exclua-os) antes de excluir a lista.`,
    )
  }
  const { error } = await getDb().from('lists').delete().eq('id', id)
  if (error) throw fromDbError(error)
  await logAudit('list.deleted', { type: 'list', id })
}

// ---------------------------------------------------------------------
// Acesso pelo visitante
// ---------------------------------------------------------------------

const UNLOCK_PER_IP: RateLimitPolicy = { max: 8, windowSeconds: 15 * 60, lockSeconds: 30 * 60 }
const UNLOCK_PER_LIST: RateLimitPolicy = { max: 60, windowSeconds: 60 * 60, lockSeconds: 15 * 60 }

/** O visitante atual já liberou esta lista (cookie válido e senha não trocada)? */
export async function hasListAccess(list: PrivateList): Promise<boolean> {
  const jar = await cookies()
  return verifyListToken(jar.get(listCookieName(list.id))?.value, list, getServerEnv().SESSION_SECRET)
}

/** Confere a senha com proteção contra tentativas excessivas e grava o cookie de acesso. */
export async function unlockPrivateList(slug: string, password: string, ip: string): Promise<void> {
  const env = getServerEnv()
  const list = await getListBySlug(slug)
  if (!list || !list.isActive) throw new AppError('NOT_FOUND', 'Lista não encontrada.')

  const limits = [
    { key: `list:${list.id}:ip:${hashForKey(ip, env.CODE_ENCRYPTION_KEY)}`, policy: UNLOCK_PER_IP },
    { key: `list:${list.id}:all`, policy: UNLOCK_PER_LIST },
  ]
  await assertNotLocked(supabaseRateLimitStore, limits)

  const { data, error } = await getDb().from('lists').select('password_hash').eq('id', list.id).single()
  if (error) throw fromDbError(error)
  const ok = await verifyListPassword(password, (data as { password_hash: string }).password_hash)
  if (!ok) {
    const wait = await registerFailure(supabaseRateLimitStore, limits)
    throw new AppError(
      wait > 0 ? 'RATE_LIMITED' : 'UNAUTHORIZED',
      wait > 0 ? 'Muitas tentativas. Aguarde alguns minutos e tente de novo.' : 'Senha incorreta.',
      { retryAfter: wait || undefined },
    )
  }

  const jar = await cookies()
  jar.set(listCookieName(list.id), await createListToken(list.id, list.passwordVersion, env.SESSION_SECRET), {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: LIST_SESSION_TTL_SECONDS,
  })
}

/**
 * Produto de lista privada só pode ser marcado por quem abriu a lista com a
 * senha. Produto da lista principal segue livre (só exige o código).
 */
export async function assertProductAccess(productId: string): Promise<void> {
  const { data, error } = await getDb().from('products').select('list_id').eq('id', productId).maybeSingle()
  if (error) throw fromDbError(error)
  const listId = (data as { list_id: string | null } | null)?.list_id ?? null
  if (!listId) return
  const list = await getListById(listId)
  if (!list || !(await hasListAccess(list))) {
    throw new AppError('FORBIDDEN', 'Abra a lista com a senha antes de marcar este presente.')
  }
}
