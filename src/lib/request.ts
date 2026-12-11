import 'server-only'
import { NextResponse } from 'next/server'
import { AppError, isAppError } from './errors'

export function getClientIp(headers: Headers): string {
  const forwarded = headers.get('x-forwarded-for')
  if (forwarded) {
    const first = forwarded.split(',')[0]?.trim()
    if (first) return first
  }
  return headers.get('x-real-ip')?.trim() || 'unknown'
}

/** Rejeita POSTs vindos de outra origem (defesa extra contra CSRF). */
export function assertSameOrigin(request: Request): void {
  const origin = request.headers.get('origin')
  if (!origin) return
  const host = request.headers.get('x-forwarded-host') ?? request.headers.get('host')
  try {
    if (host && new URL(origin).host !== host) {
      throw new AppError('FORBIDDEN', 'Origem não permitida.')
    }
  } catch (e) {
    if (isAppError(e)) throw e
    throw new AppError('FORBIDDEN', 'Origem inválida.')
  }
}

export async function readJson(request: Request, maxBytes = 64 * 1024): Promise<unknown> {
  const text = await request.text()
  if (text.length > maxBytes) throw new AppError('VALIDATION', 'Requisição grande demais.')
  try {
    return JSON.parse(text)
  } catch {
    throw new AppError('VALIDATION', 'JSON inválido.')
  }
}

export function jsonError(error: unknown): NextResponse {
  if (isAppError(error)) {
    const headers: Record<string, string> = { 'Cache-Control': 'no-store' }
    if (error.retryAfter) headers['Retry-After'] = String(error.retryAfter)
    return NextResponse.json(
      { ok: false, error: error.message, code: error.code, retryAfter: error.retryAfter },
      { status: error.status, headers },
    )
  }
  console.error('[api] erro inesperado', error)
  return NextResponse.json(
    { ok: false, error: 'Algo deu errado. Tente novamente em instantes.', code: 'INTERNAL' },
    { status: 500, headers: { 'Cache-Control': 'no-store' } },
  )
}

export function jsonOk<T>(data: T, init?: { status?: number; headers?: Record<string, string> }): NextResponse {
  return NextResponse.json(
    { ok: true, ...data },
    { status: init?.status ?? 200, headers: { 'Cache-Control': 'no-store', ...init?.headers } },
  )
}
