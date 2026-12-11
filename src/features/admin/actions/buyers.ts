'use server'

import { z } from 'zod'
import { buyerInputSchema } from '@/schemas'
import {
  createBuyer,
  deleteBuyer,
  revealBuyerCode,
  rotateBuyerCode,
  setBuyerActive,
  updateBuyer,
} from '@/services/buyers.service'
import { logAudit } from '@/services/audit.service'
import { parseInput, runAdmin } from './run'

const id = z.uuid()
const customCode = z.string().trim().max(20).optional().nullable()

export async function createBuyerAction(input: { name: string; notes?: string | null; code?: string | null }) {
  return runAdmin(async () => {
    const data = parseInput(buyerInputSchema, input)
    return createBuyer(data.name, data.notes, parseInput(customCode, input.code))
  }, 'Comprador cadastrado.')
}

export async function updateBuyerAction(buyerId: string, input: { name: string; notes?: string | null }) {
  return runAdmin(async () => {
    const data = parseInput(buyerInputSchema, input)
    await updateBuyer(parseInput(id, buyerId), data.name, data.notes)
  }, 'Comprador atualizado.')
}

export async function setBuyerActiveAction(buyerId: string, active: boolean) {
  return runAdmin(() => setBuyerActive(parseInput(id, buyerId), parseInput(z.boolean(), active)), active ? 'Comprador reativado.' : 'Comprador desativado.')
}

export async function rotateBuyerCodeAction(buyerId: string, code?: string | null) {
  return runAdmin(async () => ({ code: await rotateBuyerCode(parseInput(id, buyerId), parseInput(customCode, code)) }), 'Código alterado. O anterior não funciona mais.')
}

export async function revealBuyerCodeAction(buyerId: string) {
  return runAdmin(async () => {
    const code = await revealBuyerCode(parseInput(id, buyerId))
    await logAudit('buyer.code_revealed', { type: 'buyer', id: buyerId })
    return { code }
  })
}

export async function deleteBuyerAction(buyerId: string) {
  return runAdmin(() => deleteBuyer(parseInput(id, buyerId)), 'Comprador excluído.')
}
