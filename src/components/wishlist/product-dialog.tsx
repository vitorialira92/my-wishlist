'use client'

import { ExternalLink, Gift, Info } from 'lucide-react'
import { useState } from 'react'
import type { PublicProduct } from '@/types/domain'
import { Dialog } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Badge, Notice } from '@/components/ui/misc'
import { computeBestPrice } from '@/lib/pricing'
import { formatBRL, formatDateTime } from '@/lib/format'
import { storeName } from '@/lib/stores'
import { cn } from '@/lib/cn'
import { ProductImage } from './product-image'
import { PurchaseFlow } from './purchase-flow'

interface Props {
  product: PublicProduct | null
  categoryLabel: string
  onClose: () => void
  onReserved: (id: string) => void
  onConflict: () => void
}

export function ProductDialog({ product, categoryLabel, onClose, onReserved, onConflict }: Props) {
  const [buying, setBuying] = useState(false)
  const [justReserved, setJustReserved] = useState(false)

  function close() {
    setBuying(false)
    setJustReserved(false)
    onClose()
  }

  if (!product) return null
  const best = computeBestPrice(product.links)
  const sorted = [...product.links].sort((a, b) => {
    if (a.currentPrice === null) return 1
    if (b.currentPrice === null) return -1
    return a.currentPrice - b.currentPrice
  })
  const reserved = product.reserved && !justReserved

  return (
    <Dialog open onOpenChange={(o) => !o && close()} title={product.name} size="xl" hideTitle>
      <div className="grid gap-6 md:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] md:gap-9">
        <div className="relative aspect-[4/5] max-h-[38dvh] w-full overflow-hidden rounded-xs bg-linen md:max-h-none">
          <ProductImage src={product.imageUrl} alt={product.name} priority className={cn('p-8', product.reserved && 'opacity-50 grayscale')} />
        </div>

        <div className="flex min-w-0 flex-col">
          {categoryLabel ? <p className="text-[13px] text-stone">{categoryLabel}</p> : null}
          <h2 className="mt-1 font-serif text-[30px] leading-[1.05] font-medium text-balance sm:text-[38px]">{product.name}</h2>
          {product.description ? (
            <p className="mt-3 max-w-prose text-[15px] leading-relaxed text-taupe text-pretty whitespace-pre-line">{product.description}</p>
          ) : null}

          <h3 className="mt-7 font-serif text-[22px]">Onde comprar</h3>
          {sorted.length === 0 ? (
            <p className="mt-2 text-[15px] text-taupe">
              Nenhuma loja cadastrada ainda.
              {product.referencePrice !== null ? ` Valor de referência: ${formatBRL(product.referencePrice)}.` : ''}
            </p>
          ) : (
            <ul className="mt-2 divide-y divide-sand border-y border-sand">
              {sorted.map((link) => {
                const isBest = best.linkIds.includes(link.id)
                const out = link.availability === 'out_of_stock'
                return (
                  <li key={link.id} className={cn('flex flex-wrap items-center gap-x-4 gap-y-2 py-3.5', isBest && 'bg-wine-tint/40 -mx-3 px-3')}>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-serif text-[19px]">{storeName(link.store)}</span>
                        {isBest ? <Badge tone="wine">{best.tie ? 'Melhor preço (empate)' : 'Melhor preço'}</Badge> : null}
                        {out ? <Badge tone="muted">Esgotado</Badge> : null}
                      </div>
                      <p className="mt-0.5 text-[12px] text-stone">
                        {link.priceUpdatedAt ? `Preço anotado em ${formatDateTime(link.priceUpdatedAt)}` : 'Preço a confirmar na loja'}
                      </p>
                    </div>
                    <div className="text-right tabular">
                      <p className={cn('text-[16px] font-semibold', out && 'text-stone')}>
                        {link.currentPrice !== null ? formatBRL(link.currentPrice) : '—'}
                      </p>
                      {link.previousPrice !== null && link.currentPrice !== null && link.previousPrice > link.currentPrice ? (
                        <s className="text-[12px] text-stone">{formatBRL(link.previousPrice)}</s>
                      ) : null}
                    </div>
                    <a
                      href={link.url}
                      target="_blank"
                      rel="noopener noreferrer nofollow"
                      className="inline-flex min-h-10 items-center gap-1.5 rounded-xs border border-espresso/70 px-3 text-[13px] font-medium hover:bg-espresso hover:text-ivory"
                    >
                      Abrir na loja
                      <ExternalLink className="h-3.5 w-3.5" aria-hidden />
                      <span className="sr-only">(abre em nova aba)</span>
                    </a>
                  </li>
                )
              })}
            </ul>
          )}
          <p className="mt-2 flex items-start gap-1.5 text-[12px] text-stone">
            <Info className="mt-px h-3.5 w-3.5 shrink-0" aria-hidden />
            Os valores podem não incluir frete e podem ter mudado na loja desde a última atualização.
          </p>

          <div className="mt-7 border-t border-sand pt-5">
            {reserved ? (
              <Notice tone="wine" icon={<Gift className="h-5 w-5" aria-hidden />} title="Este presente já foi comprado">
                Alguém já garantiu este item. Que tal escolher outro da lista?
              </Notice>
            ) : !product.available && !justReserved ? (
              <Notice tone="neutral" title="Indisponível no momento">
                Este item está pausado na lista e não pode ser marcado como comprado agora.
              </Notice>
            ) : buying || justReserved ? (
              <PurchaseFlow
                productId={product.id}
                productName={product.name}
                onCancel={close}
                onReserved={() => {
                  setJustReserved(true)
                  onReserved(product.id)
                }}
                onConflict={onConflict}
              />
            ) : (
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-[13px] text-taupe sm:max-w-[26ch]">Comprou este presente? Marque aqui para ninguém repetir.</p>
                <Button size="lg" onClick={() => setBuying(true)}>
                  Quero comprar
                </Button>
              </div>
            )}
          </div>
        </div>
      </div>
    </Dialog>
  )
}
