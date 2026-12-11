import { describe, expect, it, vi } from 'vitest'
import { hashBuyerCode } from '@/lib/crypto'
import { AppError } from '@/lib/errors'
import type { RateLimitStore } from '@/lib/rate-limit'
import { authenticateBuyer, reserveWithCode, type ReservationDeps } from '@/services/reservations.service'

const KEY = 'ef'.repeat(32)
const ADDRESS = {
  recipientName: 'Ana',
  cep: '01310-100',
  street: 'Av. Paulista',
  number: '1000',
  complement: '',
  neighborhood: 'Bela Vista',
  city: 'São Paulo',
  state: 'SP',
  instructions: '',
}

function deps(overrides: Partial<ReservationDeps> = {}) {
  const buyers = new Map([
    [hashBuyerCode('A7K9M2', KEY), { id: 'b1', name: 'Ana Souza', isActive: true }],
    [hashBuyerCode('ZZ22ZZ', KEY), { id: 'b2', name: 'Bia', isActive: false }],
  ])
  const reserved = new Set<string>()
  let locked = 0
  const fails: string[] = []
  const rateLimit: RateLimitStore = {
    status: async () => locked,
    fail: async (key, policy) => {
      fails.push(key)
      if (fails.filter((k) => k === key).length >= policy.max) locked = policy.lockSeconds
      return locked
    },
  }
  const d: ReservationDeps = {
    rateLimit,
    findBuyerByCodeHash: async (h) => buyers.get(h) ?? null,
    reserveProduct: vi.fn(async (productId: string) => {
      if (reserved.has(productId)) throw new AppError('CONFLICT', 'Este presente acabou de ser marcado como comprado por outra pessoa.')
      reserved.add(productId)
      return { reservationId: 'r1', reservedAt: new Date().toISOString() }
    }),
    getAddress: async () => ADDRESS,
    secretKey: KEY,
    ...overrides,
  }
  return { d, fails }
}

describe('fluxo de reserva', () => {
  it('reserva com código válido e devolve o endereço', async () => {
    const { d } = deps()
    const r = await reserveWithCode(d, { productId: 'p1', code: 'a7k9m2', ip: '1.1.1.1' })
    expect(r.buyerFirstName).toBe('Ana')
    expect(r.address.city).toBe('São Paulo')
  })

  it('recusa código inexistente e conta tentativa', async () => {
    const { d, fails } = deps()
    await expect(reserveWithCode(d, { productId: 'p1', code: 'QQQQQQ', ip: '1.1.1.1' })).rejects.toMatchObject({ code: 'UNAUTHORIZED' })
    expect(fails).toHaveLength(2) // chave por IP + chave global
    expect(d.reserveProduct).not.toHaveBeenCalled()
  })

  it('recusa código mal formado sem consultar o banco', async () => {
    const find = vi.fn(async () => null)
    const { d } = deps({ findBuyerByCodeHash: find })
    await expect(authenticateBuyer(d, '<script>', '1.1.1.1')).rejects.toMatchObject({ code: 'UNAUTHORIZED' })
    expect(find).not.toHaveBeenCalled()
  })

  it('recusa comprador desativado', async () => {
    const { d } = deps()
    await expect(reserveWithCode(d, { productId: 'p1', code: 'ZZ22ZZ', ip: '1.1.1.1' })).rejects.toMatchObject({ code: 'FORBIDDEN' })
  })

  it('segunda reserva do mesmo produto falha com conflito', async () => {
    const { d } = deps()
    await reserveWithCode(d, { productId: 'p1', code: 'A7K9M2', ip: '1.1.1.1' })
    await expect(reserveWithCode(d, { productId: 'p1', code: 'A7K9M2', ip: '1.1.1.1' })).rejects.toMatchObject({ code: 'CONFLICT' })
  })

  it('bloqueia após muitas tentativas, inclusive para código válido', async () => {
    const { d } = deps()
    for (let i = 0; i < 7; i++) {
      await expect(authenticateBuyer(d, 'QQQQQQ', '9.9.9.9')).rejects.toMatchObject({ code: 'UNAUTHORIZED' })
    }
    await expect(authenticateBuyer(d, 'QQQQQQ', '9.9.9.9')).rejects.toMatchObject({ code: 'RATE_LIMITED' })
    await expect(authenticateBuyer(d, 'A7K9M2', '9.9.9.9')).rejects.toMatchObject({ code: 'RATE_LIMITED' })
  })
})
