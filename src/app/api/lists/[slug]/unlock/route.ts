import { firstError, listUnlockSchema } from '@/schemas'
import { AppError } from '@/lib/errors'
import { assertSameOrigin, getClientIp, jsonError, jsonOk, readJson } from '@/lib/request'
import { unlockPrivateList } from '@/services/lists.service'

export const dynamic = 'force-dynamic'

export async function POST(request: Request, ctx: { params: Promise<{ slug: string }> }) {
  try {
    assertSameOrigin(request)
    const { slug } = await ctx.params
    const parsed = listUnlockSchema.safeParse(await readJson(request))
    if (!parsed.success) throw new AppError('VALIDATION', firstError(parsed.error))
    await unlockPrivateList(slug, parsed.data.password, getClientIp(request.headers))
    return jsonOk({})
  } catch (e) {
    return jsonError(e)
  }
}
