'use client'

import { useId } from 'react'
import type { Category } from '@/types/domain'
import type { AvailabilityFilter, FilterState } from '@/lib/filters'
import { parseMoney } from '@/lib/format'
import { PRICE_BANDS, type PriceBandId } from '@/lib/pricing'
import { cn } from '@/lib/cn'

interface Props {
  categories: Category[]
  filters: FilterState
  onChange: (next: FilterState) => void
  counts: { all: number; available: number; purchased: number }
}

const AVAILABILITY: { id: AvailabilityFilter; label: string }[] = [
  { id: 'all', label: 'Todos' },
  { id: 'available', label: 'Disponíveis' },
  { id: 'purchased', label: 'Já comprados' },
]

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <fieldset className="border-t border-sand pt-4 pb-6">
      <legend className="float-left mb-3 w-full font-serif text-xl">{title}</legend>
      <div className="clear-both">{children}</div>
    </fieldset>
  )
}

function Option({
  type,
  name,
  checked,
  onChange,
  children,
  indent,
}: {
  type: 'radio' | 'checkbox'
  name: string
  checked: boolean
  onChange: () => void
  children: React.ReactNode
  indent?: boolean
}) {
  return (
    <label className={cn('flex min-h-10 cursor-pointer items-center gap-3 text-[15px]', indent && 'pl-7 text-[14px] text-taupe')}>
      <input type={type} name={name} checked={checked} onChange={onChange} className="h-[18px] w-[18px] shrink-0 accent-wine" />
      <span className={cn(checked && 'text-espresso')}>{children}</span>
    </label>
  )
}

export function FilterPanel({ categories, filters, onChange, counts }: Props) {
  const uid = useId()
  const set = (patch: Partial<FilterState>) => onChange({ ...filters, ...patch })

  function toggleCategory(id: string) {
    const selected = filters.categoryIds.includes(id)
    const cat = categories.find((c) => c.id === id)
    const subIds = new Set(cat?.subcategories.map((s) => s.id) ?? [])
    set({
      categoryIds: selected ? filters.categoryIds.filter((c) => c !== id) : [...filters.categoryIds, id],
      // ao desmarcar a categoria, limpa as subcategorias dela
      subcategoryIds: selected ? filters.subcategoryIds.filter((s) => !subIds.has(s)) : filters.subcategoryIds,
    })
  }

  function toggleSub(id: string) {
    set({
      subcategoryIds: filters.subcategoryIds.includes(id)
        ? filters.subcategoryIds.filter((s) => s !== id)
        : [...filters.subcategoryIds, id],
    })
  }

  return (
    <div>
      <Section title="Disponibilidade">
        {AVAILABILITY.map((a) => (
          <Option
            key={a.id}
            type="radio"
            name={`${uid}-availability`}
            checked={filters.availability === a.id}
            onChange={() => set({ availability: a.id })}
          >
            {a.label} <span className="tabular text-stone">({a.id === 'all' ? counts.all : counts[a.id]})</span>
          </Option>
        ))}
      </Section>

      {categories.length > 0 ? (
        <Section title="Categorias">
          {categories.map((c) => {
            const checked = filters.categoryIds.includes(c.id)
            return (
              <div key={c.id}>
                <Option type="checkbox" name={`${uid}-cat`} checked={checked} onChange={() => toggleCategory(c.id)}>
                  {c.name}
                </Option>
                {checked
                  ? c.subcategories.map((s) => (
                      <Option
                        key={s.id}
                        indent
                        type="checkbox"
                        name={`${uid}-sub`}
                        checked={filters.subcategoryIds.includes(s.id)}
                        onChange={() => toggleSub(s.id)}
                      >
                        {s.name}
                      </Option>
                    ))
                  : null}
              </div>
            )
          })}
        </Section>
      ) : null}

      <Section title="Preço">
        <Option
          type="radio"
          name={`${uid}-price`}
          checked={!filters.band && filters.customMin === null && filters.customMax === null}
          onChange={() => set({ band: null, customMin: null, customMax: null })}
        >
          Qualquer valor
        </Option>
        {PRICE_BANDS.map((b) => (
          <Option
            key={b.id}
            type="radio"
            name={`${uid}-price`}
            checked={filters.band === b.id && filters.customMin === null && filters.customMax === null}
            onChange={() => set({ band: b.id as PriceBandId, customMin: null, customMax: null })}
          >
            {b.label}
          </Option>
        ))}
        <div className="mt-3 grid grid-cols-2 gap-3">
          <label className="flex flex-col gap-1 text-[13px] text-taupe">
            Mínimo (R$)
            <input
              inputMode="decimal"
              placeholder="0"
              value={filters.customMin ?? ''}
              onChange={(e) => set({ customMin: parseMoney(e.target.value), band: null })}
              className="min-h-11 rounded-xs border border-sand bg-white/70 px-3 text-[15px] text-espresso focus:border-espresso focus:outline-none"
            />
          </label>
          <label className="flex flex-col gap-1 text-[13px] text-taupe">
            Máximo (R$)
            <input
              inputMode="decimal"
              placeholder="sem limite"
              value={filters.customMax ?? ''}
              onChange={(e) => set({ customMax: parseMoney(e.target.value), band: null })}
              className="min-h-11 rounded-xs border border-sand bg-white/70 px-3 text-[15px] text-espresso focus:border-espresso focus:outline-none"
            />
          </label>
        </div>
      </Section>
    </div>
  )
}
