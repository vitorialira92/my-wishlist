'use client'

import * as RadixDialog from '@radix-ui/react-dialog'
import { X } from 'lucide-react'
import type { ReactNode } from 'react'
import { cn } from '@/lib/cn'

interface DialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: ReactNode
  description?: ReactNode
  children: ReactNode
  size?: 'sm' | 'md' | 'lg' | 'xl'
  hideTitle?: boolean
}

const SIZES = { sm: 'sm:max-w-md', md: 'sm:max-w-lg', lg: 'sm:max-w-2xl', xl: 'sm:max-w-4xl' }

export function Dialog({ open, onOpenChange, title, description, children, size = 'md', hideTitle }: DialogProps) {
  return (
    <RadixDialog.Root open={open} onOpenChange={onOpenChange}>
      <RadixDialog.Portal>
        <RadixDialog.Overlay className="fixed inset-0 z-40 bg-espresso/35 backdrop-blur-[2px] animate-fade-in" />
        <RadixDialog.Content
          className={cn(
            'fixed z-50 flex max-h-[92dvh] w-full flex-col bg-ivory text-espresso shadow-[0_30px_80px_-20px_rgba(58,38,32,0.45)] focus:outline-none',
            // mobile: painel que sobe da base; desktop: modal centralizado
            'inset-x-0 bottom-0 rounded-t-[6px] animate-sheet-in sm:inset-auto sm:top-1/2 sm:left-1/2 sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-xs sm:animate-pop-in',
            SIZES[size],
          )}
        >
          <div
            className={cn(
              'flex items-start justify-between gap-4',
              hideTitle ? 'absolute top-2 right-2 z-10' : 'border-b border-sand/70 px-5 pt-5 pb-4 sm:px-7',
            )}
          >
            <div className={cn(hideTitle && 'sr-only')}>
              <RadixDialog.Title className="font-serif text-[26px] leading-tight font-medium">{title}</RadixDialog.Title>
              {description ? (
                <RadixDialog.Description className="mt-1 text-sm text-taupe">{description}</RadixDialog.Description>
              ) : (
                <RadixDialog.Description className="sr-only">{typeof title === 'string' ? title : 'Janela'}</RadixDialog.Description>
              )}
            </div>
            <RadixDialog.Close
              className={cn(
                'ml-auto inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xs text-taupe hover:bg-linen hover:text-espresso',
                hideTitle ? 'bg-ivory/90' : '-mt-1 -mr-2',
              )}
              aria-label="Fechar"
            >
              <X className="h-5 w-5" aria-hidden />
            </RadixDialog.Close>
          </div>
          <div className="overflow-y-auto overscroll-contain px-5 py-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:px-7 sm:py-6">
            {children}
          </div>
        </RadixDialog.Content>
      </RadixDialog.Portal>
    </RadixDialog.Root>
  )
}
