import 'server-only'
import { createCipheriv, createDecipheriv, createHash, createHmac, randomBytes, randomInt, timingSafeEqual } from 'node:crypto'

/** Alfabeto sem caracteres ambíguos (sem 0/O, 1/I/L). 31 símbolos. */
export const CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'
export const CODE_LENGTH = 6

export function generateBuyerCode(): string {
  let out = ''
  for (let i = 0; i < CODE_LENGTH; i++) out += CODE_ALPHABET[randomInt(CODE_ALPHABET.length)]
  return out
}

/** Normaliza o que a pessoa digitou: maiúsculas, sem espaços nem hífens. */
export function normalizeBuyerCode(input: string): string {
  return input.toUpperCase().replace(/[\s-]/g, '')
}

export function isWellFormedBuyerCode(code: string): boolean {
  if (code.length !== CODE_LENGTH) return false
  for (const ch of code) if (!CODE_ALPHABET.includes(ch)) return false
  return true
}

export function maskCodeHint(code: string): string {
  return code.slice(-2)
}

function deriveKey(masterHex: string, label: string): Buffer {
  return createHmac('sha256', Buffer.from(masterHex, 'hex')).update(`wishlist:${label}`).digest()
}

/** Hash determinístico (HMAC-SHA256 com chave secreta) para busca e unicidade. */
export function hashBuyerCode(code: string, masterHex: string): string {
  return createHmac('sha256', deriveKey(masterHex, 'buyer-code-hmac')).update(code).digest('hex')
}

/** Cifra AES-256-GCM. Formato: v1.<iv>.<tag>.<ciphertext> (base64url). */
export function encryptSecret(plain: string, masterHex: string, label = 'buyer-code-aes'): string {
  const key = deriveKey(masterHex, label)
  const iv = randomBytes(12)
  const cipher = createCipheriv('aes-256-gcm', key, iv)
  const enc = Buffer.concat([cipher.update(plain, 'utf8'), cipher.final()])
  const tag = cipher.getAuthTag()
  return ['v1', iv.toString('base64url'), tag.toString('base64url'), enc.toString('base64url')].join('.')
}

export function decryptSecret(payload: string, masterHex: string, label = 'buyer-code-aes'): string {
  const [version, ivB64, tagB64, dataB64] = payload.split('.')
  if (version !== 'v1' || !ivB64 || !tagB64 || !dataB64) throw new Error('Formato cifrado inválido')
  const key = deriveKey(masterHex, label)
  const decipher = createDecipheriv('aes-256-gcm', key, Buffer.from(ivB64, 'base64url'))
  decipher.setAuthTag(Buffer.from(tagB64, 'base64url'))
  return Buffer.concat([decipher.update(Buffer.from(dataB64, 'base64url')), decipher.final()]).toString('utf8')
}

/** Comparação em tempo constante de strings de tamanho arbitrário. */
export function safeEqual(a: string, b: string): boolean {
  const ha = createHash('sha256').update(a).digest()
  const hb = createHash('sha256').update(b).digest()
  return timingSafeEqual(ha, hb) && a.length === b.length
}

export function hashForKey(value: string, masterHex: string): string {
  return createHmac('sha256', deriveKey(masterHex, 'rate-limit-key')).update(value).digest('hex').slice(0, 32)
}
