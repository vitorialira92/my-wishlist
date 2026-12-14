import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { getListBySlug, hasListAccess } from '@/services/lists.service'
import { getPrivateWishlist } from '@/services/wishlist.service'
import { WishlistView } from '@/components/wishlist/wishlist-view'
import { ListUnlockForm } from '@/components/wishlist/list-unlock-form'
import { UnavailableState } from '@/components/wishlist/unavailable-state'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: 'Lista privada',
  robots: { index: false, follow: false },
  referrer: 'no-referrer',
}

export default async function PrivateListPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  let list
  try {
    list = await getListBySlug(slug)
  } catch (e) {
    console.error('[private-list] falha ao carregar a lista', e)
    return <UnavailableState />
  }
  if (!list || !list.isActive) notFound()

  if (!(await hasListAccess(list))) {
    return <ListUnlockForm slug={list.slug} />
  }

  let data
  try {
    data = await getPrivateWishlist(list)
  } catch (e) {
    console.error('[private-list] não foi possível carregar a lista', e)
    return <UnavailableState />
  }
  return <WishlistView initial={data} endpoint={`/api/lists/${list.slug}`} />
}
