import 'server-only'
import type { Category, PrivateList, Product, Settings, WishlistPayload } from '@/types/domain'
import { listCategories } from './catalog.service'
import { listProducts } from './products.service'
import { getSettings } from './settings.service'
import { toPublicProduct } from './mappers'

function buildPayload(settings: Settings, categories: Category[], products: Product[]): WishlistPayload {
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

/**
 * Lista principal (pública). Só produtos sem lista privada.
 * Nunca inclui compradores, códigos ou endereço.
 */
export async function getPublicWishlist(): Promise<WishlistPayload> {
  const [settings, categories, products] = await Promise.all([
    getSettings(),
    listCategories(),
    listProducts({ listId: null }),
  ])
  return buildPayload(settings, categories, products)
}

/**
 * Lista privada. Usa os textos da própria lista e as preferências de exibição
 * gerais; mostra só as categorias que têm produtos nela.
 * Quem chama é responsável por conferir o acesso antes.
 */
export async function getPrivateWishlist(list: PrivateList): Promise<WishlistPayload> {
  const [settings, categories, products] = await Promise.all([
    getSettings(),
    listCategories(),
    listProducts({ listId: list.id }),
  ])
  const usedCategories = new Set(products.map((p) => p.categoryId).filter(Boolean))
  const usedSubcategories = new Set(products.map((p) => p.subcategoryId).filter(Boolean))
  const listCategoriesOnly = categories
    .filter((c) => usedCategories.has(c.id))
    .map((c) => ({ ...c, subcategories: c.subcategories.filter((s) => usedSubcategories.has(s.id)) }))
  return buildPayload(
    { ...settings, title: list.title, subtitle: list.subtitle, occasion: list.occasion, intro: list.intro },
    listCategoriesOnly,
    products,
  )
}
