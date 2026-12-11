import type { Category, PublicProduct, SortOption } from '@/types/domain'
import { displayPrice, inBand, inPriceRange, type PriceBandId } from './pricing'
import { storeName } from './stores'

export type AvailabilityFilter = 'all' | 'available' | 'purchased'

export interface FilterState {
  query: string
  categoryIds: string[]
  subcategoryIds: string[]
  band: PriceBandId | null
  customMin: number | null
  customMax: number | null
  availability: AvailabilityFilter
  sort: SortOption
}

export const SORT_OPTIONS: { id: SortOption; label: string }[] = [
  { id: 'position', label: 'Em destaque' },
  { id: 'created', label: 'Ordem de cadastro' },
  { id: 'price_asc', label: 'Menor preço' },
  { id: 'price_desc', label: 'Maior preço' },
  { id: 'name', label: 'Ordem alfabética' },
]

export function emptyFilters(sort: SortOption = 'position'): FilterState {
  return {
    query: '',
    categoryIds: [],
    subcategoryIds: [],
    band: null,
    customMin: null,
    customMax: null,
    availability: 'all',
    sort,
  }
}

export function hasActiveFilters(f: FilterState, defaultSort: SortOption): boolean {
  return Boolean(
    f.query.trim() ||
      f.categoryIds.length ||
      f.subcategoryIds.length ||
      f.band ||
      f.customMin !== null ||
      f.customMax !== null ||
      f.availability !== 'all' ||
      f.sort !== defaultSort,
  )
}

export function normalizeText(s: string): string {
  return s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .trim()
}

const collator = new Intl.Collator('pt-BR', { sensitivity: 'base' })

export function applyFilters(products: PublicProduct[], categories: Category[], f: FilterState): PublicProduct[] {
  const subToCategory = new Map<string, string>()
  const names = new Map<string, string>()
  for (const c of categories) {
    names.set(c.id, c.name)
    for (const s of c.subcategories) {
      subToCategory.set(s.id, c.id)
      names.set(s.id, s.name)
    }
  }
  const selectedSubsByCategory = new Map<string, Set<string>>()
  for (const subId of f.subcategoryIds) {
    const catId = subToCategory.get(subId)
    if (!catId) continue
    if (!selectedSubsByCategory.has(catId)) selectedSubsByCategory.set(catId, new Set())
    selectedSubsByCategory.get(catId)?.add(subId)
  }

  const terms = normalizeText(f.query).split(/\s+/).filter(Boolean)
  const useCustom = f.customMin !== null || f.customMax !== null

  const filtered = products.filter((p) => {
    if (f.availability === 'available' && (!p.available || p.reserved)) return false
    if (f.availability === 'purchased' && !p.reserved) return false

    if (f.categoryIds.length > 0 && (!p.categoryId || !f.categoryIds.includes(p.categoryId))) return false
    if (p.categoryId && selectedSubsByCategory.has(p.categoryId)) {
      const subs = selectedSubsByCategory.get(p.categoryId)
      if (!p.subcategoryId || !subs?.has(p.subcategoryId)) return false
    } else if (f.categoryIds.length === 0 && selectedSubsByCategory.size > 0) {
      return false
    }

    const price = displayPrice(p)
    if (useCustom) {
      if (!inPriceRange(price, f.customMin, f.customMax)) return false
    } else if (f.band && !inBand(price, f.band)) {
      return false
    }

    if (terms.length > 0) {
      const haystack = normalizeText(
        [
          p.name,
          p.description ?? '',
          p.categoryId ? (names.get(p.categoryId) ?? '') : '',
          p.subcategoryId ? (names.get(p.subcategoryId) ?? '') : '',
          ...p.links.map((l) => storeName(l.store)),
        ].join(' '),
      )
      if (!terms.every((t) => haystack.includes(t))) return false
    }
    return true
  })

  return sortProducts(filtered, f.sort)
}

export function sortProducts(products: PublicProduct[], sort: SortOption): PublicProduct[] {
  const withPrice = products.map((p) => ({ p, price: displayPrice(p) }))
  withPrice.sort((a, b) => {
    // presentes já comprados sempre ao final
    if (a.p.reserved !== b.p.reserved) return a.p.reserved ? 1 : -1
    switch (sort) {
      case 'price_asc':
      case 'price_desc': {
        if (a.price === null && b.price === null) break
        if (a.price === null) return 1
        if (b.price === null) return -1
        const diff = sort === 'price_asc' ? a.price - b.price : b.price - a.price
        if (diff !== 0) return diff
        break
      }
      case 'name':
        return collator.compare(a.p.name, b.p.name)
      case 'created':
        return a.p.createdAt.localeCompare(b.p.createdAt)
      case 'position':
        if (a.p.position !== b.p.position) return a.p.position - b.p.position
        break
    }
    return a.p.createdAt.localeCompare(b.p.createdAt)
  })
  return withPrice.map((x) => x.p)
}
