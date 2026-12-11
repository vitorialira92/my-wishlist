/**
 * Sessão administrativa em JWT (HS256) num cookie HttpOnly.
 * Usa apenas Web APIs (jose + crypto.subtle) para funcionar também no proxy.
 * O token carrega uma "impressão digital" do ADMIN_ACCESS_CODE: ao trocar o
 * código, todas as sessões antigas deixam de valer automaticamente.
 */
import { SignJWT, jwtVerify } from 'jose'

export const ADMIN_COOKIE = 'wl_admin'
export const ADMIN_SESSION_TTL_SECONDS = 60 * 60 * 24 * 7 // 7 dias

const encoder = new TextEncoder()

export async function adminCodeFingerprint(adminCode: string, sessionSecret: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', encoder.encode(`${sessionSecret}:${adminCode}`))
  return Array.from(new Uint8Array(digest).slice(0, 12))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
}

export async function createAdminSessionToken(adminCode: string, sessionSecret: string): Promise<string> {
  const fp = await adminCodeFingerprint(adminCode, sessionSecret)
  return new SignJWT({ role: 'admin', fp })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime(`${ADMIN_SESSION_TTL_SECONDS}s`)
    .setIssuer('my-wishlist')
    .setAudience('admin')
    .sign(encoder.encode(sessionSecret))
}

export async function verifyAdminSessionToken(
  token: string | undefined,
  adminCode: string | undefined,
  sessionSecret: string | undefined,
): Promise<boolean> {
  if (!token || !adminCode || !sessionSecret || sessionSecret.length < 32) return false
  try {
    const { payload } = await jwtVerify(token, encoder.encode(sessionSecret), {
      issuer: 'my-wishlist',
      audience: 'admin',
      algorithms: ['HS256'],
    })
    if (payload.role !== 'admin') return false
    return payload.fp === (await adminCodeFingerprint(adminCode, sessionSecret))
  } catch {
    return false
  }
}
