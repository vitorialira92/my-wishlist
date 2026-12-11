import 'server-only'
import type { WishlistPayload } from '@/types/domain'
import { listCategories } from './catalog.service'
import { listProducts } from './products.service'
import { getSettings } from './settings.service'
import { toPublicProduct } from './mappers'

/** Dados públicos da wishlist. Nunca inclui compradores, códigos ou endereço. */
export async function getPublicWishlist(): Promise<WishlistPayload> {
  const [settings, categories, products] = await Promise.all([getSettings(), listCategories(), listProducts()])
  const publicProducts = products.map(toPublicProduct)
  const purchased = publicProducts.filter((p) => p.reserved).length
  const available = publicProducts.filter((p) => p.available && !p.reserved).length
  return {
    settings,
    categories,
    products: settings.showPurchased ? publicProducts : publicProducts.filter((p) => !p.reserved),
    stats: { available, purchased, total: publicProducts.length },
    generatedAt: new Date().toISOString(),
  }
}
