/** Cliente fetch para as rotas públicas (lado do navegador). */
export interface ApiFailure {
  ok: false
  error: string
  code?: string
  retryAfter?: number
  status: number
}

export async function postJson<T>(url: string, body: unknown): Promise<({ ok: true } & T) | ApiFailure> {
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      cache: 'no-store',
    })
    const data = (await res.json().catch(() => ({}))) as Record<string, unknown>
    if (!res.ok || data.ok !== true) {
      return {
        ok: false,
        status: res.status,
        error: typeof data.error === 'string' ? data.error : 'Não foi possível concluir. Tente novamente.',
        code: typeof data.code === 'string' ? data.code : undefined,
        retryAfter: typeof data.retryAfter === 'number' ? data.retryAfter : undefined,
      }
    }
    return data as { ok: true } & T
  } catch {
    return { ok: false, status: 0, error: 'Sem conexão. Verifique a internet e tente novamente.' }
  }
}
