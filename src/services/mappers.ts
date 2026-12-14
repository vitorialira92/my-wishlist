import type {
  AuditLog,
  Availability,
  Category,
  DeliveryAddress,
  Product,
  ProductLink,
  ProductStatus,
  PublicProduct,
  Settings,
  SortOption,
  StoreId,
} from '@/types/domain'

export interface CategoryRow {
  id: string
  name: string
  position: number
  subcategories?: SubcategoryRow[]
}
export interface SubcategoryRow {
  id: string
  category_id: string
  name: string
  position: number
}
export interface LinkRow {
  id: string
  product_id: string
  store: StoreId
  url: string
  current_price: number | string | null
  previous_price: number | string | null
  availability: Availability
  price_updated_at: string | null
  position: number
}
export interface ProductRow {
  id: string
  list_id: string | null
  category_id: string | null
  subcategory_id: string | null
  name: string
  description: string | null
  image_url: string | null
  reference_price: number | string | null
  status: ProductStatus
  position: number
  reserved_at: string | null
  created_at: string
  updated_at: string
  product_links?: LinkRow[]
}
export interface SettingsRow {
  title: string
  subtitle: string
  occasion: string
  intro: string
  show_purchased: boolean
  show_store_names: boolean
  default_sort: SortOption
}
export interface AddressRow {
  recipient_name: string
  cep: string
  street: string
  number: string
  complement: string
  neighborhood: string
  city: string
  state: string
  instructions: string
}
export interface AuditRow {
  id: string
  action: string
  entity_type: string | null
  entity_id: string | null
  actor: string
  details: Record<string, unknown> | null
  created_at: string
}

export function num(v: number | string | null | undefined): number | null {
  if (v === null || v === undefined || v === '') return null
  const n = typeof v === 'number' ? v : Number(v)
  return Number.isFinite(n) ? n : null
}

export function mapCategory(row: CategoryRow): Category {
  return {
    id: row.id,
    name: row.name,
    position: row.position,
    subcategories: (row.subcategories ?? [])
      .map((s) => ({ id: s.id, categoryId: s.category_id, name: s.name, position: s.position }))
      .sort((a, b) => a.position - b.position || a.name.localeCompare(b.name, 'pt-BR')),
  }
}

export function mapLink(row: LinkRow): ProductLink {
  return {
    id: row.id,
    productId: row.product_id,
    store: row.store,
    url: row.url,
    currentPrice: num(row.current_price),
    previousPrice: num(row.previous_price),
    availability: row.availability,
    priceUpdatedAt: row.price_updated_at,
    position: row.position,
  }
}

export function mapProduct(row: ProductRow): Product {
  return {
    id: row.id,
    listId: row.list_id ?? null,
    categoryId: row.category_id,
    subcategoryId: row.subcategory_id,
    name: row.name,
    description: row.description,
    imageUrl: row.image_url,
    referencePrice: num(row.reference_price),
    status: row.status,
    position: row.position,
    reservedAt: row.reserved_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    links: (row.product_links ?? []).map(mapLink).sort((a, b) => a.position - b.position),
  }
}

/** Remove qualquer informação interna antes de enviar ao público. */
export function toPublicProduct(p: Product): PublicProduct {
  return {
    id: p.id,
    categoryId: p.categoryId,
    subcategoryId: p.subcategoryId,
    name: p.name,
    description: p.description,
    imageUrl: p.imageUrl,
    referencePrice: p.referencePrice,
    available: p.status === 'available',
    reserved: p.reservedAt !== null,
    position: p.position,
    createdAt: p.createdAt,
    links: p.links.map((l) => ({
      id: l.id,
      store: l.store,
      url: l.url,
      currentPrice: l.currentPrice,
      previousPrice: l.previousPrice,
      availability: l.availability,
      priceUpdatedAt: l.priceUpdatedAt,
    })),
  }
}

export function mapSettings(row: SettingsRow): Settings {
  return {
    title: row.title,
    subtitle: row.subtitle,
    occasion: row.occasion,
    intro: row.intro,
    showPurchased: row.show_purchased,
    showStoreNames: row.show_store_names,
    defaultSort: row.default_sort,
  }
}

export function mapAddress(row: AddressRow): DeliveryAddress {
  return {
    recipientName: row.recipient_name,
    cep: row.cep,
    street: row.street,
    number: row.number,
    complement: row.complement,
    neighborhood: row.neighborhood,
    city: row.city,
    state: row.state,
    instructions: row.instructions,
  }
}

export function mapAudit(row: AuditRow): AuditLog {
  return {
    id: row.id,
    action: row.action,
    entityType: row.entity_type,
    entityId: row.entity_id,
    actor: row.actor,
    details: row.details ?? {},
    createdAt: row.created_at,
  }
}

export const PRODUCT_SELECT =
  'id, list_id, category_id, subcategory_id, name, description, image_url, reference_price, status, position, reserved_at, created_at, updated_at, product_links(id, product_id, store, url, current_price, previous_price, availability, price_updated_at, position)'
