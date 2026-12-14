'use client'

import { MapPin, Search, SlidersHorizontal, X } from 'lucide-react'
import { useMemo, useState } from 'react'
import type { WishlistPayload } from '@/types/domain'
import { applyFilters, emptyFilters, hasActiveFilters, SORT_OPTIONS, type FilterState } from '@/lib/filters'
import { useWishlist } from '@/hooks/use-wishlist'
import { Dialog } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Select } from '@/components/ui/field'
import { FilterPanel } from './filter-panel'
import { ProductCard } from './product-card'
import { ProductDialog } from './product-dialog'
import { AddressDialog } from './address-dialog'

function countLabel(n: number, one: string, many: string) {
  return `${n} ${n === 1 ? one : many}`
}

export function WishlistView({ initial, endpoint }: { initial: WishlistPayload; endpoint?: string }) {
  const { data, refresh, markReserved } = useWishlist(initial, endpoint)
  const { settings, categories, products, stats } = data
  const [filters, setFilters] = useState<FilterState>(() => emptyFilters(settings.defaultSort))
  const [filtersOpen, setFiltersOpen] = useState(false)
  const [addressOpen, setAddressOpen] = useState(false)
  const [selectedId, setSelectedId] = useState<string | null>(null)

  const visible = useMemo(() => applyFilters(products, categories, filters), [products, categories, filters])
  const active = hasActiveFilters(filters, settings.defaultSort)
  const activeCount =
    filters.categoryIds.length +
    filters.subcategoryIds.length +
    (filters.band || filters.customMin !== null || filters.customMax !== null ? 1 : 0) +
    (filters.availability !== 'all' ? 1 : 0)

  const labels = useMemo(() => {
    const m = new Map<string, string>()
    for (const c of categories) {
      m.set(c.id, c.name)
      for (const s of c.subcategories) m.set(s.id, s.name)
    }
    return m
  }, [categories])
  const categoryLabel = (catId: string | null, subId: string | null) =>
    [catId ? labels.get(catId) : null, subId ? labels.get(subId) : null].filter(Boolean).join(' / ')

  const counts = {
    all: products.length,
    available: products.filter((p) => p.available && !p.reserved).length,
    purchased: products.filter((p) => p.reserved).length,
  }
  const selected = products.find((p) => p.id === selectedId) ?? null
  const clear = () => setFilters(emptyFilters(settings.defaultSort))

  return (
    <>
      <header className="mx-auto max-w-[1360px] px-5 pt-6 sm:px-8 sm:pt-10 lg:px-12">
        <div className="flex items-center justify-between gap-4 border-b border-espresso/80 pb-3">
          <p className="font-serif text-[17px] italic sm:text-xl">{settings.occasion}</p>
          <button
            type="button"
            onClick={() => setAddressOpen(true)}
            className="inline-flex min-h-10 shrink-0 items-center gap-1.5 text-[13px] font-medium text-taupe hover:text-espresso"
          >
            <MapPin className="h-4 w-4" aria-hidden />
            Endereço<span className="hidden sm:inline">&nbsp;para entrega</span>
          </button>
        </div>

        <h1 className="mt-6 font-serif text-[clamp(3.9rem,17vw,12.5rem)] leading-[0.8] font-medium tracking-[-0.035em] italic sm:mt-8">
          {settings.title}
        </h1>

        <div className="mt-7 grid gap-6 border-b border-sand pb-9 sm:mt-10 md:grid-cols-[1.1fr_1fr] md:gap-14">
          {settings.subtitle ? (
            <p className="font-serif text-[24px] leading-[1.2] text-balance sm:text-[30px]">{settings.subtitle}</p>
          ) : (
            <span aria-hidden className="hidden md:block" />
          )}
          <div className="flex flex-col gap-4">
            {settings.intro ? <p className="max-w-[62ch] text-[15px] leading-[1.7] text-taupe text-pretty">{settings.intro}</p> : null}
            <p className="text-[15px]" aria-live="polite">
              <span className="font-semibold tabular">{countLabel(stats.available, 'presente disponível', 'presentes disponíveis')}</span>
              <span className="text-taupe"> e </span>
              <span className="font-semibold tabular">{countLabel(stats.purchased, 'já comprado', 'já comprados')}</span>
              <span className="text-taupe">.</span>
            </p>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-[1360px] px-5 pb-24 sm:px-8 lg:px-12">
        {/* barra de busca e ordenação (fica presa ao topo ao rolar) */}
        <div className="sticky top-0 z-20 -mx-5 border-b border-sand/80 bg-ivory/95 px-5 py-3 backdrop-blur-sm sm:-mx-8 sm:px-8 lg:static lg:mx-0 lg:border-0 lg:bg-transparent lg:px-0 lg:pt-8 lg:pb-0 lg:backdrop-blur-none">
          <div className="flex flex-wrap items-center gap-2 lg:ml-[284px]">
            <label className="relative min-w-0 flex-1 basis-full sm:basis-auto">
              <span className="sr-only">Buscar na lista</span>
              <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-stone" aria-hidden />
              <input
                type="search"
                value={filters.query}
                onChange={(e) => setFilters({ ...filters, query: e.target.value })}
                placeholder="Buscar por nome, loja ou categoria"
                className="min-h-11 w-full rounded-xs border border-sand bg-white/70 pr-3 pl-9 text-[15px] placeholder:text-stone/80 focus:border-espresso focus:outline-none"
              />
            </label>
            <Button variant="secondary" className="flex-1 sm:flex-none lg:hidden" onClick={() => setFiltersOpen(true)}>
              <SlidersHorizontal className="h-4 w-4" aria-hidden />
              Filtros{activeCount ? ` (${activeCount})` : ''}
            </Button>
            <label className="flex-1 sm:w-56 sm:flex-none">
              <span className="sr-only">Ordenar por</span>
              <Select value={filters.sort} onChange={(e) => setFilters({ ...filters, sort: e.target.value as FilterState['sort'] })}>
                {SORT_OPTIONS.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.label}
                  </option>
                ))}
              </Select>
            </label>
          </div>
        </div>

        <div className="mt-6 lg:mt-8 lg:grid lg:grid-cols-[244px_minmax(0,1fr)] lg:gap-10">
          <aside className="hidden lg:block" aria-label="Filtros">
            <div className="sticky top-6">
              <FilterPanel categories={categories} filters={filters} onChange={setFilters} counts={counts} />
            </div>
          </aside>

          <section aria-labelledby="results-title">
            <div className="mb-5 flex flex-wrap items-baseline justify-between gap-2">
              <h2 id="results-title" className="text-[14px] text-taupe" aria-live="polite">
                {countLabel(visible.length, 'resultado', 'resultados')}
                {active ? ' com os filtros atuais' : ''}
              </h2>
              {active ? (
                <button type="button" onClick={clear} className="inline-flex min-h-9 items-center gap-1 text-[13px] font-medium text-wine hover:text-wine-dark">
                  <X className="h-3.5 w-3.5" aria-hidden />
                  Limpar filtros
                </button>
              ) : null}
            </div>

            {products.length === 0 ? (
              <div className="border-t border-sand py-20 text-center">
                <p className="font-serif text-3xl">A lista está sendo preparada</p>
                <p className="mx-auto mt-2 max-w-sm text-[15px] text-taupe">Os presentes aparecem aqui assim que forem cadastrados. Volte em breve.</p>
              </div>
            ) : visible.length === 0 ? (
              <div className="border-t border-sand py-20 text-center">
                <p className="font-serif text-3xl">Nenhum presente com esses filtros</p>
                <p className="mx-auto mt-2 max-w-sm text-[15px] text-taupe">Tente outra faixa de preço ou categoria.</p>
                <Button variant="secondary" className="mt-6" onClick={clear}>
                  Limpar filtros
                </Button>
              </div>
            ) : (
              <ul className="grid grid-cols-2 gap-x-4 gap-y-10 sm:gap-x-6 md:grid-cols-3 md:gap-y-14 lg:gap-x-8">
                {visible.map((p, i) => (
                  <li key={p.id} className="flex">
                    <ProductCard
                      product={p}
                      priority={i < 4}
                      categoryLabel={categoryLabel(p.categoryId, p.subcategoryId)}
                      showStoreNames={settings.showStoreNames}
                      onOpen={() => setSelectedId(p.id)}
                    />
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </main>

      <footer className="border-t border-sand py-8 text-center text-[13px] text-stone">
        Presentes marcados como comprados aparecem para todos, sem o nome de quem comprou.
      </footer>

      <Dialog open={filtersOpen} onOpenChange={setFiltersOpen} title="Filtros" size="sm">
        <FilterPanel categories={categories} filters={filters} onChange={setFilters} counts={counts} />
        <div className="sticky bottom-0 -mx-5 flex gap-2 border-t border-sand bg-ivory px-5 pt-3 sm:-mx-7 sm:px-7">
          <Button variant="ghost" className="flex-1" onClick={clear} disabled={!active}>
            Limpar
          </Button>
          <Button className="flex-[2]" onClick={() => setFiltersOpen(false)}>
            Ver {countLabel(visible.length, 'resultado', 'resultados')}
          </Button>
        </div>
      </Dialog>

      <AddressDialog open={addressOpen} onOpenChange={setAddressOpen} />

      <ProductDialog
        key={selectedId ?? 'none'}
        product={selected}
        categoryLabel={selected ? categoryLabel(selected.categoryId, selected.subcategoryId) : ''}
        onClose={() => setSelectedId(null)}
        onReserved={(id) => {
          markReserved(id)
          void refresh()
        }}
        onConflict={() => void refresh()}
      />
    </>
  )
}
