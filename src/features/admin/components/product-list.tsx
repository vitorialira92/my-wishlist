'use client'

import Link from 'next/link'
import { useMemo, useState } from 'react'
import { ArrowDown, ArrowUp, Copy, Eye, EyeOff, Pencil, Search, Trash2 } from 'lucide-react'
import type { Category, Product } from '@/types/domain'
import { useAdminAction } from '@/hooks/use-admin-action'
import { normalizeText } from '@/lib/filters'
import { computeBestPrice } from '@/lib/pricing'
import { formatBRL } from '@/lib/format'
import { storeName } from '@/lib/stores'
import { cn } from '@/lib/cn'
import { Badge } from '@/components/ui/misc'
import { Button } from '@/components/ui/button'
import { Dialog } from '@/components/ui/dialog'
import { ProductImage } from '@/components/wishlist/product-image'
import {
  deleteProductAction,
  duplicateProductAction,
  moveProductAction,
  setProductStatusAction,
} from '../actions/products'

function IconButton({
  label,
  onClick,
  disabled,
  children,
  busy,
}: {
  label: string
  onClick: () => void
  disabled?: boolean
  busy?: boolean
  children: React.ReactNode
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled || busy}
      aria-label={label}
      title={label}
      className={cn(
        'inline-flex h-9 w-9 items-center justify-center rounded-xs text-taupe hover:bg-linen hover:text-espresso disabled:opacity-35 disabled:hover:bg-transparent',
        busy && 'animate-pulse',
      )}
    >
      {children}
    </button>
  )
}

export function ProductList({
  products,
  categories,
  reorderable = true,
  listNames,
}: {
  products: Product[]
  categories: Category[]
  reorderable?: boolean
  /** presente só na visão "Todas": mostra em qual lista está cada produto */
  listNames?: Record<string, string>
}) {
  const { run, isPending } = useAdminAction()
  const [query, setQuery] = useState('')
  const [toDelete, setToDelete] = useState<Product | null>(null)

  const names = useMemo(() => {
    const m = new Map<string, string>()
    for (const c of categories) {
      m.set(c.id, c.name)
      for (const s of c.subcategories) m.set(s.id, s.name)
    }
    return m
  }, [categories])

  const filtered = useMemo(() => {
    const q = normalizeText(query)
    if (!q) return products
    return products.filter((p) => normalizeText(`${p.name} ${names.get(p.categoryId ?? '') ?? ''}`).includes(q))
  }, [products, query, names])

  if (products.length === 0) {
    return (
      <div className="border border-dashed border-sand px-6 py-16 text-center">
        <p className="font-serif text-3xl">Nenhum produto nesta lista</p>
        <p className="mt-2 text-[15px] text-taupe">Comece pelo primeiro presente; dá para importar vários de uma vez em Backup.</p>
        <Link href="/admin/produtos/novo" className="mt-6 inline-block text-[15px] font-medium underline underline-offset-4">
          Cadastrar produto
        </Link>
      </div>
    )
  }

  return (
    <>
      <label className="relative mb-4 block max-w-md">
        <span className="sr-only">Filtrar produtos</span>
        <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-stone" aria-hidden />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Filtrar por nome ou categoria"
          className="min-h-11 w-full rounded-xs border border-sand bg-white/70 pr-3 pl-9 text-[15px] focus:border-espresso focus:outline-none"
        />
      </label>
      {query ? <p className="mb-3 text-[13px] text-stone">Reordenação desativada enquanto o filtro estiver ativo.</p> : null}
      {!reorderable ? <p className="mb-3 text-[13px] text-stone">Para reordenar, escolha uma lista específica nas abas acima.</p> : null}

      <ul className="divide-y divide-sand border-y border-sand">
        {filtered.map((p, index) => {
          const best = computeBestPrice(p.links)
          const bestLink = p.links.find((l) => l.id === best.linkIds[0])
          const missingPrice = p.links.filter((l) => l.currentPrice === null).length
          return (
            <li key={p.id} className="flex flex-col gap-3 py-3 sm:flex-row sm:items-center">
              <div className="flex min-w-0 flex-1 items-center gap-3">
                <div className="h-16 w-14 shrink-0 overflow-hidden rounded-xs bg-linen">
                  <ProductImage src={p.imageUrl} alt="" className="p-1.5" />
                </div>
                <div className="min-w-0">
                  <Link href={`/admin/produtos/${p.id}`} className="block truncate font-serif text-[19px] leading-tight hover:text-wine">
                    {p.name}
                  </Link>
                  <p className="truncate text-[12px] text-stone">
                    {[names.get(p.categoryId ?? ''), names.get(p.subcategoryId ?? '')].filter(Boolean).join(' / ') || 'Sem categoria'}
                  </p>
                  <div className="mt-1 flex flex-wrap items-center gap-1.5">
                    {listNames ? <Badge tone="neutral">{p.listId ? `Privada: ${listNames[p.listId] ?? '—'}` : 'Principal'}</Badge> : null}
                    {p.reservedAt ? <Badge tone="wine">Comprado</Badge> : p.status === 'unavailable' ? <Badge tone="muted">Indisponível</Badge> : <Badge tone="sage">Disponível</Badge>}
                    <Badge tone="neutral">
                      {p.links.length} {p.links.length === 1 ? 'loja' : 'lojas'}
                    </Badge>
                    {missingPrice > 0 ? <Badge tone="ochre">{missingPrice} sem preço</Badge> : null}
                  </div>
                </div>
              </div>

              <div className="text-[14px] sm:w-40 sm:text-right">
                <p className="font-semibold tabular">{formatBRL(best.price ?? p.referencePrice)}</p>
                <p className="text-[12px] text-stone">
                  {bestLink ? storeName(bestLink.store) : p.referencePrice !== null ? 'referência' : 'sem preço'}
                </p>
              </div>

              <div className="-ml-2 flex flex-wrap items-center sm:ml-0">
                <IconButton label="Mover para cima" disabled={!reorderable || Boolean(query) || index === 0} busy={isPending(`up-${p.id}`)} onClick={() => run(`up-${p.id}`, () => moveProductAction(p.id, 'up'))}>
                  <ArrowUp className="h-4 w-4" />
                </IconButton>
                <IconButton
                  label="Mover para baixo"
                  disabled={!reorderable || Boolean(query) || index === filtered.length - 1}
                  busy={isPending(`down-${p.id}`)}
                  onClick={() => run(`down-${p.id}`, () => moveProductAction(p.id, 'down'))}
                >
                  <ArrowDown className="h-4 w-4" />
                </IconButton>
                <Link href={`/admin/produtos/${p.id}`} aria-label="Editar" title="Editar" className="inline-flex h-9 w-9 items-center justify-center rounded-xs text-taupe hover:bg-linen hover:text-espresso">
                  <Pencil className="h-4 w-4" />
                </Link>
                <IconButton label="Duplicar" busy={isPending(`dup-${p.id}`)} onClick={() => run(`dup-${p.id}`, () => duplicateProductAction(p.id))}>
                  <Copy className="h-4 w-4" />
                </IconButton>
                <IconButton
                  label={p.status === 'available' ? 'Marcar como indisponível' : 'Marcar como disponível'}
                  busy={isPending(`st-${p.id}`)}
                  onClick={() => run(`st-${p.id}`, () => setProductStatusAction(p.id, p.status === 'available' ? 'unavailable' : 'available'))}
                >
                  {p.status === 'available' ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </IconButton>
                <IconButton label="Excluir" onClick={() => setToDelete(p)}>
                  <Trash2 className="h-4 w-4" />
                </IconButton>
              </div>
            </li>
          )
        })}
      </ul>

      <Dialog open={Boolean(toDelete)} onOpenChange={(o) => !o && setToDelete(null)} title="Excluir produto?" size="sm">
        <p className="text-[15px]">
          “{toDelete?.name}” será removido da lista com todos os links e o histórico de preços.
          {toDelete?.reservedAt ? ' Ele já foi comprado: o registro da compra também será apagado.' : ''}
        </p>
        <div className="mt-6 flex justify-end gap-2">
          <Button variant="ghost" onClick={() => setToDelete(null)}>
            Cancelar
          </Button>
          <Button
            variant="danger"
            loading={isPending('delete')}
            onClick={async () => {
              if (!toDelete) return
              const r = await run('delete', () => deleteProductAction(toDelete.id))
              if (r.ok) setToDelete(null)
            }}
          >
            Excluir produto
          </Button>
        </div>
      </Dialog>
    </>
  )
}
