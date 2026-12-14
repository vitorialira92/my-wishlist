export const STORE_IDS = ['amazon', 'mercadolivre', 'shopee', 'sephora', 'belezanaweb', 'other'] as const
export type StoreId = (typeof STORE_IDS)[number]

export type ProductStatus = 'available' | 'unavailable'
export type Availability = 'in_stock' | 'out_of_stock' | 'unknown'
export type SortOption = 'position' | 'created' | 'price_asc' | 'price_desc' | 'name'

export interface Category {
  id: string
  name: string
  position: number
  subcategories: Subcategory[]
}

export interface Subcategory {
  id: string
  categoryId: string
  name: string
  position: number
}

export interface ProductLink {
  id: string
  productId: string
  store: StoreId
  url: string
  currentPrice: number | null
  previousPrice: number | null
  availability: Availability
  priceUpdatedAt: string | null
  position: number
}

export interface Product {
  id: string
  /** null = lista principal (pública) */
  listId: string | null
  categoryId: string | null
  subcategoryId: string | null
  name: string
  description: string | null
  imageUrl: string | null
  referencePrice: number | null
  status: ProductStatus
  position: number
  reservedAt: string | null
  createdAt: string
  updatedAt: string
  links: ProductLink[]
}

/** Versão pública: sem nenhum dado de comprador ou de diagnóstico interno. */
export interface PublicLink {
  id: string
  store: StoreId
  url: string
  currentPrice: number | null
  previousPrice: number | null
  availability: Availability
  priceUpdatedAt: string | null
}

export interface PublicProduct {
  id: string
  categoryId: string | null
  subcategoryId: string | null
  name: string
  description: string | null
  imageUrl: string | null
  referencePrice: number | null
  available: boolean
  reserved: boolean
  position: number
  createdAt: string
  links: PublicLink[]
}

export interface Settings {
  title: string
  subtitle: string
  occasion: string
  intro: string
  showPurchased: boolean
  showStoreNames: boolean
  defaultSort: SortOption
}

export interface DeliveryAddress {
  recipientName: string
  cep: string
  street: string
  number: string
  complement: string
  neighborhood: string
  city: string
  state: string
  instructions: string
}

/** Lista privada, acessada por /private-list/<slug> com senha. */
export interface PrivateList {
  id: string
  slug: string
  name: string
  title: string
  subtitle: string
  occasion: string
  intro: string
  isActive: boolean
  passwordVersion: number
  position: number
  createdAt: string
  updatedAt: string
}

export interface PrivateListSummary extends PrivateList {
  products: number
  purchased: number
}

export interface Buyer {
  id: string
  name: string
  codeHint: string
  isActive: boolean
  notes: string | null
  createdAt: string
  codeRotatedAt: string
  purchases: number
}

export interface ReservationRecord {
  id: string
  productId: string
  productName: string
  productImageUrl: string | null
  listName: string | null
  buyerId: string
  buyerName: string
  createdAt: string
  releasedAt: string | null
  releasedReason: string | null
  links: { store: StoreId; url: string }[]
}

export interface AuditLog {
  id: string
  action: string
  entityType: string | null
  entityId: string | null
  actor: string
  details: Record<string, unknown>
  createdAt: string
}

export interface PriceHistoryEntry {
  id: string
  linkId: string
  price: number
  recordedAt: string
}

export interface WishlistPayload {
  settings: Settings
  categories: Category[]
  products: PublicProduct[]
  stats: { available: number; purchased: number; total: number }
  generatedAt: string
}

export type ActionResult<T = undefined> =
  | { ok: true; data: T; message?: string }
  | { ok: false; error: string; fieldErrors?: Record<string, string[] | undefined> }
