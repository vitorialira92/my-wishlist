import type { Availability } from '@/types/domain'

export interface PricedLink {
  id: string
  currentPrice: number | null
  availability: Availability
}

export interface BestPrice {
  /** menor preço entre as opções não esgotadas com preço conhecido */
  price: number | null
  /** ids das opções com o menor preço (mais de um = empate) */
  linkIds: string[]
  tie: boolean
}

export function computeBestPrice(links: PricedLink[]): BestPrice {
  const candidates = links.filter((l) => l.currentPrice !== null && l.availability !== 'out_of_stock')
  if (candidates.length === 0) return { price: null, linkIds: [], tie: false }
  const min = Math.min(...candidates.map((l) => l.currentPrice as number))
  const linkIds = candidates.filter((l) => Math.abs((l.currentPrice as number) - min) < 0.005).map((l) => l.id)
  return { price: min, linkIds, tie: linkIds.length > 1 }
}

/** Preço usado para exibir, filtrar e ordenar um produto. */
export function displayPrice(product: { referencePrice: number | null; links: PricedLink[] }): number | null {
  return computeBestPrice(product.links).price ?? product.referencePrice
}

export const PRICE_BANDS = [
  { id: 'lt100', label: 'Até R$ 100', min: 0, max: 100 },
  { id: '100-250', label: 'R$ 100–250', min: 100, max: 250 },
  { id: '250-500', label: 'R$ 250–500', min: 250, max: 500 },
  { id: '500-1000', label: 'R$ 500–1.000', min: 500, max: 1000 },
  { id: 'gt1000', label: 'Acima de R$ 1.000', min: 1000, max: null },
] as const

export type PriceBandId = (typeof PRICE_BANDS)[number]['id']

export function inPriceRange(price: number | null, min: number | null, max: number | null): boolean {
  if (min === null && max === null) return true
  if (price === null) return false
  if (min !== null && price < min) return false
  if (max !== null && price > max) return false
  return true
}

/** Faixas com limites semiabertos para não contar o mesmo valor em duas faixas. */
export function inBand(price: number | null, bandId: PriceBandId): boolean {
  if (price === null) return false
  const band = PRICE_BANDS.find((b) => b.id === bandId)
  if (!band) return true
  if (band.id === 'lt100') return price <= 100
  if (band.max === null) return price > band.min
  return price > band.min && price <= band.max
}
