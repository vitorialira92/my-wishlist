import { reserveRequestSchema, firstError } from '@/schemas'
import { AppError } from '@/lib/errors'
import { assertSameOrigin, getClientIp, jsonError, jsonOk, readJson } from '@/lib/request'
import { formatAddress, isAddressFilled } from '@/lib/format'
import { defaultReservationDeps, reserveWithCode } from '@/services/reservations.service'
import { assertProductAccess } from '@/services/lists.service'

export const dynamic = 'force-dynamic'

export async function POST(request: Request) {
  try {
    assertSameOrigin(request)
    const parsed = reserveRequestSchema.safeParse(await readJson(request))
    if (!parsed.success) throw new AppError('VALIDATION', firstError(parsed.error))
    await assertProductAccess(parsed.data.productId)
    const result = await reserveWithCode(defaultReservationDeps(), {
      productId: parsed.data.productId,
      code: parsed.data.code,
      ip: getClientIp(request.headers),
    })
    return jsonOk({
      reservedAt: result.reservedAt,
      buyerFirstName: result.buyerFirstName,
      address: isAddressFilled(result.address)
        ? { text: formatAddress(result.address), instructions: result.address.instructions }
        : null,
    })
  } catch (e) {
    return jsonError(e)
  }
}
