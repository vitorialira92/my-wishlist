import { AppError } from '@/lib/errors'
import { jsonError, jsonOk } from '@/lib/request'
import { getListBySlug, hasListAccess } from '@/services/lists.service'
import { getPrivateWishlist } from '@/services/wishlist.service'

export const dynamic = 'force-dynamic'

/** Atualização periódica da lista privada; exige o cookie liberado pela senha. */
export async function GET(_request: Request, ctx: { params: Promise<{ slug: string }> }) {
  try {
    const { slug } = await ctx.params
    const list = await getListBySlug(slug)
    if (!list || !list.isActive) throw new AppError('NOT_FOUND', 'Lista não encontrada.')
    if (!(await hasListAccess(list))) throw new AppError('UNAUTHORIZED', 'Digite a senha da lista.')
    return jsonOk({ wishlist: await getPrivateWishlist(list) })
  } catch (e) {
    return jsonError(e)
  }
}
