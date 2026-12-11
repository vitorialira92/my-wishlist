import { describe, expect, it } from 'vitest'
import type { Category, PublicProduct } from '@/types/domain'
import { applyFilters, emptyFilters } from '@/lib/filters'
import { computeBestPrice, inBand } from '@/lib/pricing'
import { detectStoreFromUrl } from '@/lib/stores'

const cats: Category[] = [
  { id: 'c1', name: 'Beleza', position: 1, subcategories: [{ id: 's1', categoryId: 'c1', name: 'Perfumes', position: 1 }, { id: 's2', categoryId: 'c1', name: 'Skincare', position: 2 }] },
  { id: 'c2', name: 'Moda', position: 2, subcategories: [{ id: 's3', categoryId: 'c2', name: 'Bolsas', position: 1 }] },
]

function prod(id: string, o: Partial<PublicProduct> & { price?: number | null }): PublicProduct {
  const price = o.price === undefined ? 100 : o.price
  return {
    id, name: id, description: null, imageUrl: null, referencePrice: null, available: true, reserved: false, position: 0,
    createdAt: `2026-01-0${id.length}T00:00:00Z`, categoryId: null, subcategoryId: null,
    links: price === null ? [] : [{ id: `${id}-l`, store: 'amazon', url: 'https://x', currentPrice: price, previousPrice: null, availability: 'in_stock', priceUpdatedAt: null }],
    ...o,
  }
}

const products = [
  prod('Perfume', { categoryId: 'c1', subcategoryId: 's1', price: 300 }),
  prod('Serum', { categoryId: 'c1', subcategoryId: 's2', price: 80 }),
  prod('Bolsa', { categoryId: 'c2', subcategoryId: 's3', price: 1200, reserved: true }),
  prod('Livro', { price: null, referencePrice: 60 }),
]

describe('filtros combinados', () => {
  it('categoria + subcategoria + disponibilidade + preço', () => {
    const f = { ...emptyFilters(), categoryIds: ['c1', 'c2'], subcategoryIds: ['s1'], availability: 'available' as const }
    expect(applyFilters(products, cats, f).map((p) => p.name)).toEqual(['Perfume'])
    expect(applyFilters(products, cats, { ...f, subcategoryIds: [], band: 'lt100' }).map((p) => p.name)).toEqual(['Serum'])
  })

  it('subcategoria de uma categoria não restringe a outra categoria selecionada', () => {
    const f = { ...emptyFilters(), categoryIds: ['c1', 'c2'], subcategoryIds: ['s1'] }
    expect(applyFilters(products, cats, f).map((p) => p.name).sort()).toEqual(['Bolsa', 'Perfume'])
  })

  it('intervalo personalizado usa preço de referência quando não há loja', () => {
    expect(applyFilters(products, cats, { ...emptyFilters(), customMin: 50, customMax: 70 }).map((p) => p.name)).toEqual(['Livro'])
  })

  it('comprados e busca sem acento', () => {
    expect(applyFilters(products, cats, { ...emptyFilters(), availability: 'purchased' }).map((p) => p.name)).toEqual(['Bolsa'])
    expect(applyFilters(products, cats, { ...emptyFilters(), query: 'SÉRUM' }).map((p) => p.name)).toEqual(['Serum'])
    expect(applyFilters(products, cats, { ...emptyFilters(), query: 'beleza perf' }).map((p) => p.name)).toEqual(['Perfume'])
  })

  it('ordena por preço com comprados ao final', () => {
    const r = applyFilters(products, cats, { ...emptyFilters(), sort: 'price_desc' }).map((p) => p.name)
    expect(r).toEqual(['Perfume', 'Serum', 'Livro', 'Bolsa'])
  })

  it('faixas não se sobrepõem', () => {
    expect(inBand(100, 'lt100')).toBe(true)
    expect(inBand(100, '100-250')).toBe(false)
    expect(inBand(1000, '500-1000')).toBe(true)
    expect(inBand(1000, 'gt1000')).toBe(false)
  })
})

describe('melhor preço', () => {
  it('ignora esgotados e detecta empate', () => {
    const r = computeBestPrice([
      { id: 'a', currentPrice: 50, availability: 'out_of_stock' },
      { id: 'b', currentPrice: 90, availability: 'in_stock' },
      { id: 'c', currentPrice: 90, availability: 'unknown' },
      { id: 'd', currentPrice: null, availability: 'in_stock' },
    ])
    expect(r).toEqual({ price: 90, linkIds: ['b', 'c'], tie: true })
    expect(computeBestPrice([]).price).toBeNull()
  })
})

describe('identificação de loja', () => {
  it.each([
    ['https://www.amazon.com.br/dp/B0ABCDEFGH', 'amazon'],
    ['https://amzn.to/3abc', 'amazon'],
    ['https://produto.mercadolivre.com.br/MLB-123', 'mercadolivre'],
    ['https://shopee.com.br/x-i.1.2', 'shopee'],
    ['https://www.sephora.com.br/p/x', 'sephora'],
    ['https://www.belezanaweb.com.br/x', 'belezanaweb'],
    ['https://amazon.com.br.golpe.com/x', 'other'],
    ['nao-e-url', 'other'],
  ])('%s → %s', (url, store) => {
    expect(detectStoreFromUrl(url)).toBe(store)
  })
})
