import { adminLoginSchema, firstError } from '@/schemas'
import { AppError } from '@/lib/errors'
import { getServerEnv } from '@/lib/env'
import { assertSameOrigin, getClientIp, jsonError, jsonOk, readJson } from '@/lib/request'
import { checkAdminCode, startAdminSession } from '@/services/auth.service'
import { supabaseRateLimitStore } from '@/services/reservations.service'

export const dynamic = 'force-dynamic'

export async function POST(request: Request) {
  try {
    assertSameOrigin(request)
    const parsed = adminLoginSchema.safeParse(await readJson(request))
    if (!parsed.success) throw new AppError('VALIDATION', firstError(parsed.error))
    const env = getServerEnv()
    await checkAdminCode(parsed.data.code, {
      adminCode: env.ADMIN_ACCESS_CODE,
      secretKey: env.CODE_ENCRYPTION_KEY,
      ip: getClientIp(request.headers),
      store: supabaseRateLimitStore,
    })
    await startAdminSession()
    return jsonOk({})
  } catch (e) {
    return jsonError(e)
  }
}
