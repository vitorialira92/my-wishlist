import 'server-only'
import { revalidatePath } from 'next/cache'
import type { ZodType } from 'zod'
import { isAppError } from '@/lib/errors'
import { fieldErrorsOf, firstError } from '@/schemas'
import { requireAdmin } from '@/services/auth.service'
import type { ActionResult } from '@/types/domain'

class FieldValidationError extends Error {
  constructor(
    message: string,
    readonly fieldErrors: Record<string, string[]>,
  ) {
    super(message)
  }
}

/** Valida dados de entrada; lança erro com mensagens por campo. */
export function parseInput<T>(schema: ZodType<T>, input: unknown): T {
  const r = schema.safeParse(input)
  if (!r.success) throw new FieldValidationError(firstError(r.error), fieldErrorsOf(r.error))
  return r.data
}

/**
 * Envelopa toda server action administrativa: exige sessão válida,
 * converte erros em mensagens amigáveis e revalida o painel e a vitrine.
 */
export async function runAdmin<T>(fn: () => Promise<T>, message?: string): Promise<ActionResult<T>> {
  try {
    await requireAdmin()
    const data = await fn()
    revalidatePath('/admin', 'layout')
    revalidatePath('/')
    return { ok: true, data, message }
  } catch (e) {
    if (e instanceof FieldValidationError) return { ok: false, error: e.message, fieldErrors: e.fieldErrors }
    if (isAppError(e)) return { ok: false, error: e.message }
    console.error('[admin action]', e)
    return { ok: false, error: 'Não foi possível concluir a ação. Tente novamente.' }
  }
}
