import { getPublicWishlist } from '@/services/wishlist.service'
import { jsonError, jsonOk } from '@/lib/request'

export const dynamic = 'force-dynamic'

/** Dados públicos (sem compradores, códigos ou endereço). */
export async function GET() {
  try {
    return jsonOk({ wishlist: await getPublicWishlist() })
  } catch (e) {
    return jsonError(e)
  }
}
