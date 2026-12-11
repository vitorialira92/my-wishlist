'use client'

import { Gift } from 'lucide-react'
import type { PublicProduct } from '@/types/domain'
import { computeBestPrice } from '@/lib/pricing'
import { formatBRL } from '@/lib/format'
import { storeName } from '@/lib/stores'
import { cn } from '@/lib/cn'
import { ProductImage } from './product-image'

interface Props {
  product: PublicProduct
  categoryLabel: string
  showStoreNames: boolean
  onOpen: () => void
  priority?: boolean
}

export function ProductCard({ product, categoryLabel, showStoreNames, onOpen, priority }: Props) {
  const best = computeBestPrice(product.links)
  const bestLink = product.links.find((l) => l.id === best.linkIds[0])
  const price = best.price ?? product.referencePrice
  const previous = bestLink?.previousPrice && best.price !== null && bestLink.previousPrice > best.price ? bestLink.previousPrice : null
  const unavailable = !product.available && !product.reserved
  const muted = product.reserved || unavailable

  return (
    <article className="flex w-full flex-col" aria-labelledby={`p-${product.id}`}>
      <button
        type="button"
        onClick={onOpen}
        className="group relative block aspect-[4/5] w-full overflow-hidden rounded-xs bg-linen text-left"
        aria-label={`Ver detalhes de ${product.name}`}
      >
        <ProductImage
          src={product.imageUrl}
          alt=""
          priority={priority}
          className={cn(
            'p-5 transition-transform duration-500 sm:p-8 group-hover:scale-[1.025]',
            muted && 'opacity-45 grayscale',
          )}
        />
        {product.reserved ? (
          <span className="absolute inset-x-0 bottom-0 flex items-center gap-2 bg-ivory/92 px-3 py-2.5 font-serif text-[17px] italic text-wine sm:px-4 sm:text-lg">
            <Gift className="h-4 w-4 shrink-0" aria-hidden />
            Já presenteado
          </span>
        ) : unavailable ? (
          <span className="absolute inset-x-0 bottom-0 bg-ivory/92 px-3 py-2.5 font-serif text-[17px] italic text-taupe sm:px-4 sm:text-lg">
            Indisponível no momento
          </span>
        ) : null}
      </button>

      <div className={cn('flex flex-1 flex-col pt-3', muted && 'text-taupe')}>
        {categoryLabel ? <p className="text-[12px] text-stone">{categoryLabel}</p> : null}
        <h3 id={`p-${product.id}`} className="mt-0.5 font-serif text-[19px] leading-[1.15] font-medium text-balance sm:text-[22px]">
          <button type="button" onClick={onOpen} className="text-left hover:text-wine">
            {product.name}
          </button>
        </h3>

        <div className="mt-2 flex flex-wrap items-baseline gap-x-2 tabular">
          <span className={cn('text-[15px] font-semibold', muted && 'font-medium')}>
            {price !== null ? formatBRL(price) : 'Preço a confirmar'}
          </span>
          {previous ? <s className="text-[13px] text-stone">{formatBRL(previous)}</s> : null}
        </div>

        {!muted && best.price !== null && showStoreNames && bestLink ? (
          <p className="mt-0.5 text-[12px] text-taupe">
            {best.tie ? 'Mesmo preço em mais de uma loja' : `Menor preço: ${storeName(bestLink.store)}`}
          </p>
        ) : null}

        {product.reserved ? (
          <p className="sr-only">Este presente já foi comprado.</p>
        ) : !unavailable ? (
          <p className="mt-1 flex items-center gap-1.5 text-[12px] text-sage">
            <span className="h-1.5 w-1.5 rounded-full bg-sage" aria-hidden />
            Disponível para presentear
          </p>
        ) : null}

        <button
          type="button"
          onClick={onOpen}
          className="mt-auto self-start pt-3 text-[13px] font-medium text-espresso underline decoration-sand underline-offset-[5px] hover:decoration-espresso"
        >
          {product.reserved ? 'Ver detalhes' : 'Ver opções de compra'}
        </button>
      </div>
    </article>
  )
}
