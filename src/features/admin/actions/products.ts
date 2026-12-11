'use server'

import { z } from 'zod'
import { productInputSchema } from '@/schemas'
import {
  createProduct,
  deleteProduct,
  duplicateProduct,
  moveProduct,
  setProductStatus,
  updateProduct,
} from '@/services/products.service'
import { getPriceHistory } from '@/services/prices.service'
import { parseInput, runAdmin } from './run'

const id = z.uuid()

export async function saveProductAction(productId: string | null, input: unknown) {
  return runAdmin(async () => {
    const data = parseInput(productInputSchema, input)
    if (productId) {
      await updateProduct(parseInput(id, productId), data)
      return { id: productId }
    }
    return { id: await createProduct(data) }
  }, 'Produto salvo.')
}

export async function deleteProductAction(productId: string) {
  return runAdmin(() => deleteProduct(parseInput(id, productId)), 'Produto removido.')
}

export async function duplicateProductAction(productId: string) {
  return runAdmin(async () => ({ id: await duplicateProduct(parseInput(id, productId)) }), 'Produto duplicado.')
}

export async function moveProductAction(productId: string, direction: 'up' | 'down' | 'top' | 'bottom') {
  return runAdmin(() => moveProduct(parseInput(id, productId), parseInput(z.enum(['up', 'down', 'top', 'bottom']), direction)))
}

export async function setProductStatusAction(productId: string, status: 'available' | 'unavailable') {
  return runAdmin(
    () => setProductStatus(parseInput(id, productId), parseInput(z.enum(['available', 'unavailable']), status)),
    'Disponibilidade atualizada.',
  )
}

export async function getPriceHistoryAction(productId: string) {
  return runAdmin(() => getPriceHistory(parseInput(id, productId)))
}
