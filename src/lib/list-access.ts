import 'server-only'
import { randomBytes, randomInt, scrypt as scryptCb, timingSafeEqual, type ScryptOptions } from 'node:crypto'
import { SignJWT, jwtVerify } from 'jose'

/**
 * Senhas e sessões das listas privadas.
 * - A senha é guardada só como hash scrypt (com sal aleatório).
 * - Quem acerta a senha recebe um cookie HttpOnly assinado, válido para
 *   aquela lista e para a versão atual da senha: trocar a senha ou desativar
 *   a lista invalida todos os acessos já concedidos.
 */

const SCRYPT = { N: 16384, r: 8, p: 1, keylen: 32 }
const encoder = new TextEncoder()

function scrypt(password: string, salt: Buffer, keylen: number, opts: ScryptOptions): Promise<Buffer> {
  return new Promise((resolve, reject) =>
    scryptCb(password.normalize('NFKC'), salt, keylen, opts, (err, key) => (err ? reject(err) : resolve(key))),
  )
}

export async function hashListPassword(password: string): Promise<string> {
  const salt = randomBytes(16)
  const key = await scrypt(password, salt, SCRYPT.keylen, { N: SCRYPT.N, r: SCRYPT.r, p: SCRYPT.p })
  return ['scrypt', SCRYPT.N, SCRYPT.r, SCRYPT.p, salt.toString('base64url'), key.toString('base64url')].join('$')
}

export async function verifyListPassword(password: string, stored: string): Promise<boolean> {
  const [algo, n, r, p, saltB64, keyB64] = stored.split('$')
  if (algo !== 'scrypt' || !n || !r || !p || !saltB64 || !keyB64) return false
  const expected = Buffer.from(keyB64, 'base64url')
  const actual = await scrypt(password, Buffer.from(saltB64, 'base64url'), expected.length, {
    N: Number(n),
    r: Number(r),
    p: Number(p),
  })
  return actual.length === expected.length && timingSafeEqual(actual, expected)
}

/** Endereço difícil de adivinhar: 12 caracteres sem ambíguos (ex.: k7m2p9x4qahd). */
const SLUG_ALPHABET = 'abcdefghjkmnpqrstuvwxyz23456789'
export function generateListSlug(length = 12): string {
  let out = ''
  for (let i = 0; i < length; i++) out += SLUG_ALPHABET[randomInt(SLUG_ALPHABET.length)]
  return out
}

export const SLUG_PATTERN = /^[a-z0-9][a-z0-9-]{1,58}[a-z0-9]$/

export function listCookieName(listId: string): string {
  return `wl_list_${listId.replace(/-/g, '')}`
}

export const LIST_SESSION_TTL_SECONDS = 60 * 60 * 24 * 30 // 30 dias

export async function createListToken(listId: string, passwordVersion: number, secret: string): Promise<string> {
  return new SignJWT({ lid: listId, pv: passwordVersion })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime(`${LIST_SESSION_TTL_SECONDS}s`)
    .setIssuer('my-wishlist')
    .setAudience('private-list')
    .sign(encoder.encode(secret))
}

export async function verifyListToken(
  token: string | undefined,
  list: { id: string; passwordVersion: number; isActive: boolean },
  secret: string,
): Promise<boolean> {
  if (!token || !list.isActive) return false
  try {
    const { payload } = await jwtVerify(token, encoder.encode(secret), {
      issuer: 'my-wishlist',
      audience: 'private-list',
      algorithms: ['HS256'],
    })
    return payload.lid === list.id && payload.pv === list.passwordVersion
  } catch {
    return false
  }
}
