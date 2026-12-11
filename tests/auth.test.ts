import { describe, expect, it } from 'vitest'
import { NextRequest } from 'next/server'
import { createAdminSessionToken, verifyAdminSessionToken, ADMIN_COOKIE } from '@/lib/session'
import {
  CODE_ALPHABET,
  decryptSecret,
  encryptSecret,
  generateBuyerCode,
  hashBuyerCode,
  isWellFormedBuyerCode,
  normalizeBuyerCode,
  safeEqual,
} from '@/lib/crypto'
import { checkAdminCode } from '@/services/auth.service'
import type { RateLimitStore } from '@/lib/rate-limit'
import { proxy } from '@/proxy'

const SECRET = 'x'.repeat(48)
const KEY = 'ab'.repeat(32)

function memoryStore(): RateLimitStore & { fails: Map<string, number> } {
  const fails = new Map<string, number>()
  const locks = new Map<string, number>()
  return {
    fails,
    async status(key) {
      return locks.get(key) ?? 0
    },
    async fail(key, policy) {
      const n = (fails.get(key) ?? 0) + 1
      fails.set(key, n)
      if (n >= policy.max) {
        locks.set(key, policy.lockSeconds)
        return policy.lockSeconds
      }
      return 0
    },
  }
}

describe('sessão administrativa', () => {
  it('aceita token válido e recusa adulterado', async () => {
    const token = await createAdminSessionToken('codigo-admin-forte-123', SECRET)
    expect(await verifyAdminSessionToken(token, 'codigo-admin-forte-123', SECRET)).toBe(true)
    expect(await verifyAdminSessionToken(token.slice(0, -3) + 'abc', 'codigo-admin-forte-123', SECRET)).toBe(false)
    expect(await verifyAdminSessionToken(token, 'codigo-admin-forte-123', 'y'.repeat(48))).toBe(false)
    expect(await verifyAdminSessionToken(undefined, 'codigo-admin-forte-123', SECRET)).toBe(false)
  })

  it('trocar o código administrativo invalida sessões antigas', async () => {
    const token = await createAdminSessionToken('codigo-antigo-0000000', SECRET)
    expect(await verifyAdminSessionToken(token, 'codigo-novo-111111111', SECRET)).toBe(false)
  })
})

describe('login administrativo', () => {
  it('aceita o código correto e recusa o errado', async () => {
    const store = memoryStore()
    await expect(checkAdminCode('certo-certo-certo', { adminCode: 'certo-certo-certo', secretKey: KEY, ip: '1.1.1.1', store })).resolves.toBeUndefined()
    await expect(checkAdminCode('errado', { adminCode: 'certo-certo-certo', secretKey: KEY, ip: '1.1.1.1', store })).rejects.toMatchObject({
      code: 'UNAUTHORIZED',
    })
  })

  it('bloqueia após tentativas excessivas, mesmo com o código certo', async () => {
    const store = memoryStore()
    const opts = { adminCode: 'certo-certo-certo', secretKey: KEY, ip: '2.2.2.2', store }
    for (let i = 0; i < 4; i++) await expect(checkAdminCode('x', opts)).rejects.toMatchObject({ code: 'UNAUTHORIZED' })
    await expect(checkAdminCode('x', opts)).rejects.toMatchObject({ code: 'RATE_LIMITED' })
    await expect(checkAdminCode('certo-certo-certo', opts)).rejects.toMatchObject({ code: 'RATE_LIMITED' })
  })
})

describe('códigos de comprador', () => {
  it('gera 6 caracteres do alfabeto sem ambíguos', () => {
    for (let i = 0; i < 500; i++) {
      const c = generateBuyerCode()
      expect(c).toHaveLength(6)
      expect(isWellFormedBuyerCode(c)).toBe(true)
    }
    for (const ch of '01ILO') expect(CODE_ALPHABET.includes(ch)).toBe(false)
  })

  it('normaliza entrada e gera hash determinístico dependente da chave', () => {
    expect(normalizeBuyerCode(' a7k-9m2 ')).toBe('A7K9M2')
    expect(hashBuyerCode('A7K9M2', KEY)).toBe(hashBuyerCode('A7K9M2', KEY))
    expect(hashBuyerCode('A7K9M2', KEY)).not.toBe(hashBuyerCode('A7K9M2', 'cd'.repeat(32)))
    expect(hashBuyerCode('A7K9M2', KEY)).not.toContain('A7K9M2')
  })

  it('cifra e decifra (AES-GCM) e detecta adulteração', () => {
    const enc = encryptSecret('A7K9M2', KEY)
    expect(enc).not.toContain('A7K9M2')
    expect(decryptSecret(enc, KEY)).toBe('A7K9M2')
    const parts = enc.split('.')
    parts[3] = Buffer.from('ZZZZZZ').toString('base64url')
    expect(() => decryptSecret(parts.join('.'), KEY)).toThrow()
  })

  it('comparação em tempo constante', () => {
    expect(safeEqual('abc', 'abc')).toBe(true)
    expect(safeEqual('abc', 'abd')).toBe(false)
    expect(safeEqual('abc', 'abcd')).toBe(false)
  })
})

describe('permissões no proxy', () => {
  process.env.ADMIN_ACCESS_CODE = 'codigo-admin-forte-123'
  process.env.SESSION_SECRET = SECRET

  it('redireciona páginas do painel sem sessão para o login', async () => {
    const res = await proxy(new NextRequest('http://localhost/admin/produtos'))
    expect(res.status).toBe(307)
    expect(res.headers.get('location')).toBe('http://localhost/admin/login')
  })

  it('responde 401 para APIs administrativas sem sessão', async () => {
    const res = await proxy(new NextRequest('http://localhost/api/admin/export/buyers'))
    expect(res.status).toBe(401)
  })

  it('libera a página de login e quem tem sessão válida', async () => {
    expect((await proxy(new NextRequest('http://localhost/admin/login'))).headers.get('x-middleware-next')).toBe('1')
    const token = await createAdminSessionToken('codigo-admin-forte-123', SECRET)
    const req = new NextRequest('http://localhost/admin', { headers: { cookie: `${ADMIN_COOKIE}=${token}` } })
    expect((await proxy(req)).headers.get('x-middleware-next')).toBe('1')
  })
})
