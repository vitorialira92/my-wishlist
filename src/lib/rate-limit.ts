import 'server-only'
import { AppError } from './errors'

export interface RateLimitPolicy {
  /** falhas permitidas dentro da janela antes do bloqueio */
  max: number
  windowSeconds: number
  lockSeconds: number
}

export const POLICIES = {
  buyerPerIp: { max: 8, windowSeconds: 15 * 60, lockSeconds: 30 * 60 },
  buyerGlobal: { max: 80, windowSeconds: 60 * 60, lockSeconds: 15 * 60 },
  adminPerIp: { max: 5, windowSeconds: 15 * 60, lockSeconds: 60 * 60 },
  adminGlobal: { max: 25, windowSeconds: 60 * 60, lockSeconds: 30 * 60 },
} satisfies Record<string, RateLimitPolicy>

/** Abstração mínima para permitir testes sem banco. */
export interface RateLimitStore {
  status(key: string): Promise<number>
  fail(key: string, policy: RateLimitPolicy): Promise<number>
}

export interface Limited {
  key: string
  policy: RateLimitPolicy
}

export async function assertNotLocked(store: RateLimitStore, keys: Limited[]): Promise<void> {
  const waits = await Promise.all(keys.map((k) => store.status(k.key)))
  const retryAfter = Math.max(0, ...waits)
  if (retryAfter > 0) {
    const minutes = Math.ceil(retryAfter / 60)
    throw new AppError(
      'RATE_LIMITED',
      `Muitas tentativas incorretas. Aguarde ${minutes} minuto${minutes > 1 ? 's' : ''} e tente novamente.`,
      { retryAfter },
    )
  }
}

export async function registerFailure(store: RateLimitStore, keys: Limited[]): Promise<number> {
  const waits = await Promise.all(keys.map((k) => store.fail(k.key, k.policy)))
  return Math.max(0, ...waits)
}
