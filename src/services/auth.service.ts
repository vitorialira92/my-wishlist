import 'server-only'
import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { getServerEnv } from '@/lib/env'
import { AppError } from '@/lib/errors'
import { hashForKey, safeEqual } from '@/lib/crypto'
import { assertNotLocked, POLICIES, registerFailure, type RateLimitStore } from '@/lib/rate-limit'
import { ADMIN_COOKIE, ADMIN_SESSION_TTL_SECONDS, createAdminSessionToken, verifyAdminSessionToken } from '@/lib/session'
import { logAudit } from './audit.service'

/** Lógica pura do login (testável): valida rate limit e compara em tempo constante. */
export async function checkAdminCode(
  input: string,
  opts: { adminCode: string; secretKey: string; ip: string; store: RateLimitStore },
): Promise<void> {
  const limits = [
    { key: `admin:ip:${hashForKey(opts.ip, opts.secretKey)}`, policy: POLICIES.adminPerIp },
    { key: 'admin:global', policy: POLICIES.adminGlobal },
  ]
  await assertNotLocked(opts.store, limits)
  if (!safeEqual(input.trim(), opts.adminCode)) {
    const wait = await registerFailure(opts.store, limits)
    throw new AppError(
      wait > 0 ? 'RATE_LIMITED' : 'UNAUTHORIZED',
      wait > 0 ? 'Muitas tentativas. O acesso foi bloqueado temporariamente.' : 'Código administrativo incorreto.',
      { retryAfter: wait || undefined },
    )
  }
}

export async function startAdminSession(): Promise<void> {
  const env = getServerEnv()
  const token = await createAdminSessionToken(env.ADMIN_ACCESS_CODE, env.SESSION_SECRET)
  const jar = await cookies()
  jar.set(ADMIN_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: ADMIN_SESSION_TTL_SECONDS,
  })
  await logAudit('admin.login', { type: 'session' })
}

export async function endAdminSession(): Promise<void> {
  const jar = await cookies()
  jar.delete(ADMIN_COOKIE)
}

export async function isAdmin(): Promise<boolean> {
  const env = getServerEnv()
  const jar = await cookies()
  return verifyAdminSessionToken(jar.get(ADMIN_COOKIE)?.value, env.ADMIN_ACCESS_CODE, env.SESSION_SECRET)
}

/** Para páginas: redireciona ao login se não houver sessão válida. */
export async function requireAdminPage(): Promise<void> {
  if (!(await isAdmin())) redirect('/admin/login')
}

/** Para server actions e rotas: lança erro se não houver sessão válida. */
export async function requireAdmin(): Promise<void> {
  if (!(await isAdmin())) throw new AppError('UNAUTHORIZED', 'Sessão expirada. Entre novamente.')
}
