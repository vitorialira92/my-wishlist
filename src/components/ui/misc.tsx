'use client'

import { Check, Copy } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { toast } from 'sonner'
import { cn } from '@/lib/cn'

type Tone = 'neutral' | 'wine' | 'sage' | 'ochre' | 'muted'
const TONES: Record<Tone, string> = {
  neutral: 'bg-linen text-espresso',
  wine: 'bg-wine-tint text-wine-dark',
  sage: 'bg-sage-tint text-sage',
  ochre: 'bg-ochre-tint text-ochre',
  muted: 'bg-transparent text-stone border border-sand',
}

export function Badge({ tone = 'neutral', children, className }: { tone?: Tone; children: ReactNode; className?: string }) {
  return (
    <span className={cn('inline-flex items-center gap-1 rounded-xs px-2 py-0.5 text-[12px] font-medium', TONES[tone], className)}>
      {children}
    </span>
  )
}

export function Skeleton({ className }: { className?: string }) {
  return <div aria-hidden className={cn('animate-shimmer rounded-xs bg-linen', className)} />
}

export function CopyButton({
  text,
  label = 'Copiar',
  copiedLabel = 'Copiado',
  className,
}: {
  text: string
  label?: string
  copiedLabel?: string
  className?: string
}) {
  const [copied, setCopied] = useState(false)
  async function copy() {
    try {
      await navigator.clipboard.writeText(text)
      setCopied(true)
      toast.success(copiedLabel)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      toast.error('Não foi possível copiar. Selecione o texto e copie manualmente.')
    }
  }
  return (
    <button
      type="button"
      onClick={copy}
      className={cn(
        'inline-flex min-h-10 items-center gap-2 rounded-xs border border-sand px-3 text-[13px] font-medium text-espresso hover:border-espresso',
        className,
      )}
    >
      {copied ? <Check className="h-4 w-4 text-sage" aria-hidden /> : <Copy className="h-4 w-4" aria-hidden />}
      {copied ? copiedLabel : label}
    </button>
  )
}

export function Notice({
  tone = 'neutral',
  icon,
  title,
  children,
  className,
}: {
  tone?: 'neutral' | 'ochre' | 'wine' | 'sage'
  icon?: ReactNode
  title?: ReactNode
  children?: ReactNode
  className?: string
}) {
  const tones = {
    neutral: 'border-sand bg-linen/60 text-espresso',
    ochre: 'border-ochre/50 bg-ochre-tint text-[#5c300c]',
    wine: 'border-wine/40 bg-wine-tint text-wine-dark',
    sage: 'border-sage/40 bg-sage-tint text-[#2f4631]',
  }
  return (
    <div className={cn('flex gap-3 rounded-xs border px-4 py-3 text-sm leading-relaxed', tones[tone], className)}>
      {icon ? <span className="mt-0.5 shrink-0">{icon}</span> : null}
      <div className="min-w-0">
        {title ? <p className="font-semibold">{title}</p> : null}
        {children}
      </div>
    </div>
  )
}
