import 'server-only'
import { getDb } from '@/lib/supabase'
import { getServerEnv } from '@/lib/env'
import { AppError, fromDbError } from '@/lib/errors'
import {
  decryptSecret,
  encryptSecret,
  generateBuyerCode,
  hashBuyerCode,
  isWellFormedBuyerCode,
  maskCodeHint,
  normalizeBuyerCode,
} from '@/lib/crypto'
import type { Buyer } from '@/types/domain'
import { logAudit } from './audit.service'

interface BuyerRow {
  id: string
  name: string
  code_hint: string
  is_active: boolean
  notes: string | null
  created_at: string
  code_rotated_at: string
}

function codeColumns(code: string) {
  const key = getServerEnv().CODE_ENCRYPTION_KEY
  return {
    code_hash: hashBuyerCode(code, key),
    code_ciphertext: encryptSecret(code, key),
    code_hint: maskCodeHint(code),
  }
}

export async function listBuyers(): Promise<Buyer[]> {
  const db = getDb()
  const [{ data, error }, { data: res, error: resError }] = await Promise.all([
    db.from('buyers').select('id, name, code_hint, is_active, notes, created_at, code_rotated_at').order('name'),
    db.from('reservations').select('buyer_id').is('released_at', null),
  ])
  if (error) throw fromDbError(error)
  if (resError) throw fromDbError(resError)
  const counts = new Map<string, number>()
  for (const r of res as { buyer_id: string }[]) counts.set(r.buyer_id, (counts.get(r.buyer_id) ?? 0) + 1)
  return (data as BuyerRow[]).map((b) => ({
    id: b.id,
    name: b.name,
    codeHint: b.code_hint,
    isActive: b.is_active,
    notes: b.notes,
    createdAt: b.created_at,
    codeRotatedAt: b.code_rotated_at,
    purchases: counts.get(b.id) ?? 0,
  }))
}

/** Gera um código novo, garantindo unicidade (o índice único é a garantia final). */
async function insertWithUniqueCode<T>(write: (code: string) => Promise<{ error: { code?: string } | null; data?: T }>, preferred?: string) {
  for (let attempt = 0; attempt < 6; attempt++) {
    const code = attempt === 0 && preferred ? preferred : generateBuyerCode()
    const { error, data } = await write(code)
    if (!error) return { code, data }
    if (error.code === '23505') {
      if (preferred && attempt === 0) throw new AppError('CONFLICT', 'Esse código já está em uso. Escolha outro.')
      continue
    }
    throw fromDbError(error)
  }
  throw new AppError('INTERNAL', 'Não foi possível gerar um código único. Tente novamente.')
}

function validateCustomCode(raw: string | null | undefined): string | undefined {
  if (!raw) return undefined
  const code = normalizeBuyerCode(raw)
  if (!isWellFormedBuyerCode(code)) {
    throw new AppError(
      'VALIDATION',
      'O código deve ter 6 caracteres usando letras maiúsculas e números, sem 0, 1, I, L ou O.',
    )
  }
  return code
}

export async function createBuyer(name: string, notes: string | null, customCode?: string | null): Promise<{ id: string; code: string }> {
  const preferred = validateCustomCode(customCode)
  const { code, data } = await insertWithUniqueCode(async (candidate) => {
    const r = await getDb()
      .from('buyers')
      .insert({ name, notes, ...codeColumns(candidate) })
      .select('id')
      .single()
    return { error: r.error, data: r.data as { id: string } | undefined }
  }, preferred)
  const id = data?.id ?? ''
  await logAudit('buyer.created', { type: 'buyer', id }, { name })
  return { id, code }
}

export async function updateBuyer(id: string, name: string, notes: string | null): Promise<void> {
  const { error } = await getDb().from('buyers').update({ name, notes }).eq('id', id)
  if (error) throw fromDbError(error)
}

export async function setBuyerActive(id: string, active: boolean): Promise<void> {
  const { error } = await getDb().from('buyers').update({ is_active: active }).eq('id', id)
  if (error) throw fromDbError(error)
  await logAudit(active ? 'buyer.activated' : 'buyer.deactivated', { type: 'buyer', id })
}

/** Troca o código (o antigo deixa de funcionar imediatamente). */
export async function rotateBuyerCode(id: string, customCode?: string | null): Promise<string> {
  const preferred = validateCustomCode(customCode)
  const { code } = await insertWithUniqueCode(async (candidate) => {
    const r = await getDb()
      .from('buyers')
      .update({ ...codeColumns(candidate), code_rotated_at: new Date().toISOString() })
      .eq('id', id)
      .select('id')
      .single()
    return { error: r.error }
  }, preferred)
  await logAudit('buyer.code_rotated', { type: 'buyer', id })
  return code
}

export async function revealBuyerCode(id: string): Promise<string> {
  const { data, error } = await getDb().from('buyers').select('code_ciphertext').eq('id', id).maybeSingle()
  if (error) throw fromDbError(error)
  if (!data) throw new AppError('NOT_FOUND', 'Comprador não encontrado.')
  return decryptSecret((data as { code_ciphertext: string }).code_ciphertext, getServerEnv().CODE_ENCRYPTION_KEY)
}

export async function deleteBuyer(id: string): Promise<void> {
  const { count, error: countError } = await getDb()
    .from('reservations')
    .select('id', { count: 'exact', head: true })
    .eq('buyer_id', id)
  if (countError) throw fromDbError(countError)
  if ((count ?? 0) > 0) {
    throw new AppError('CONFLICT', 'Este comprador tem compras registradas. Desative-o em vez de excluir.')
  }
  const { error } = await getDb().from('buyers').delete().eq('id', id)
  if (error) throw fromDbError(error)
  await logAudit('buyer.deleted', { type: 'buyer', id })
}

export async function findBuyerByCodeHash(codeHash: string): Promise<{ id: string; name: string; isActive: boolean } | null> {
  const { data, error } = await getDb()
    .from('buyers')
    .select('id, name, is_active')
    .eq('code_hash', codeHash)
    .maybeSingle()
  if (error) throw fromDbError(error)
  if (!data) return null
  const row = data as { id: string; name: string; is_active: boolean }
  return { id: row.id, name: row.name, isActive: row.is_active }
}
