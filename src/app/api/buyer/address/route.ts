import { addressRequestSchema, firstError } from '@/schemas'
import { AppError } from '@/lib/errors'
import { assertSameOrigin, getClientIp, jsonError, jsonOk, readJson } from '@/lib/request'
import { formatAddress, isAddressFilled } from '@/lib/format'
import { authenticateBuyer, defaultReservationDeps } from '@/services/reservations.service'

export const dynamic = 'force-dynamic'

/** O endereço só é revelado para quem tem um código de comprador ativo. */
export async function POST(request: Request) {
  try {
    assertSameOrigin(request)
    const parsed = addressRequestSchema.safeParse(await readJson(request))
    if (!parsed.success) throw new AppError('VALIDATION', firstError(parsed.error))
    const deps = defaultReservationDeps()
    const buyer = await authenticateBuyer(deps, parsed.data.code, getClientIp(request.headers))
    const address = await deps.getAddress()
    return jsonOk({
      buyerFirstName: buyer.name.split(/\s+/)[0],
      address: isAddressFilled(address) ? { text: formatAddress(address), instructions: address.instructions } : null,
    })
  } catch (e) {
    return jsonError(e)
  }
}
