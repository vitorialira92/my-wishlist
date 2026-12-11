'use client'

import { Gift } from 'lucide-react'
import { useState } from 'react'
import { cn } from '@/lib/cn'

/** Imagem de loja externa (domínios variados): <img> simples com fallback. */
export function ProductImage({ src, alt, className, priority }: { src: string | null; alt: string; className?: string; priority?: boolean }) {
  const [failed, setFailed] = useState(false)
  if (!src || failed) {
    return (
      <div className={cn('flex h-full w-full items-center justify-center text-stone/70', className)} aria-hidden>
        <Gift className="h-10 w-10" strokeWidth={1.2} />
      </div>
    )
  }
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      alt={alt}
      loading={priority ? 'eager' : 'lazy'}
      decoding="async"
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={cn('h-full w-full object-contain mix-blend-multiply', className)}
    />
  )
}
