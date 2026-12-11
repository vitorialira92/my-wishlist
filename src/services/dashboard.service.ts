import 'server-only'
import { displayPrice } from '@/lib/pricing'
import { listCategories } from './catalog.service'
import { listProducts } from './products.service'
import { listBuyers } from './buyers.service'
import { listReservations } from './reservations.service'

export async function getDashboard() {
  const [products, categories, buyers, reservations] = await Promise.all([
    listProducts(),
    listCategories(),
    listBuyers(),
    listReservations(false),
  ])
  const purchased = products.filter((p) => p.reservedAt).length
  const availableProducts = products.filter((p) => p.status === 'available' && !p.reservedAt)
  const availableValue = availableProducts.reduce((sum, p) => sum + (displayPrice(p) ?? 0), 0)
  const withoutPrice = availableProducts.filter((p) => displayPrice(p) === null).length

  const byCategory = [
    ...categories.map((c) => ({
      id: c.id,
      name: c.name,
      total: products.filter((p) => p.categoryId === c.id).length,
      purchased: products.filter((p) => p.categoryId === c.id && p.reservedAt).length,
    })),
    {
      id: 'none',
      name: 'Sem categoria',
      total: products.filter((p) => !p.categoryId).length,
      purchased: products.filter((p) => !p.categoryId && p.reservedAt).length,
    },
  ].filter((c) => c.total > 0)

  return {
    totals: {
      products: products.length,
      available: availableProducts.length,
      purchased,
      unavailable: products.filter((p) => p.status === 'unavailable' && !p.reservedAt).length,
      buyers: buyers.length,
      activeBuyers: buyers.filter((b) => b.isActive).length,
    },
    availableValue,
    withoutPrice,
    byCategory,
    recent: reservations.slice(0, 6),
  }
}
