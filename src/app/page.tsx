import { getPublicWishlist } from '@/services/wishlist.service'
import { WishlistView } from '@/components/wishlist/wishlist-view'
import { UnavailableState } from '@/components/wishlist/unavailable-state'

export const dynamic = 'force-dynamic'

export default async function HomePage() {
  let data
  try {
    data = await getPublicWishlist()
  } catch (e) {
    console.error('[home] não foi possível carregar a lista', e)
    return <UnavailableState />
  }
  return <WishlistView initial={data} />
}
