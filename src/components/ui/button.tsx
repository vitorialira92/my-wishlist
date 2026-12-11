import { forwardRef, type ButtonHTMLAttributes } from 'react'
import { LoaderCircle } from 'lucide-react'
import { cn } from '@/lib/cn'

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'quiet'
type Size = 'sm' | 'md' | 'lg' | 'icon'

const VARIANTS: Record<Variant, string> = {
  primary: 'bg-espresso text-ivory hover:bg-wine-dark disabled:bg-stone',
  secondary: 'border border-espresso/80 text-espresso hover:bg-espresso hover:text-ivory disabled:border-sand disabled:text-stone disabled:hover:bg-transparent',
  ghost: 'text-espresso hover:bg-linen disabled:text-stone',
  danger: 'bg-wine text-ivory hover:bg-wine-dark disabled:bg-stone',
  quiet: 'text-taupe underline decoration-sand underline-offset-4 hover:text-espresso hover:decoration-espresso',
}

const SIZES: Record<Size, string> = {
  sm: 'min-h-9 px-3 text-[13px]',
  md: 'min-h-11 px-5 text-sm',
  lg: 'min-h-12 px-6 text-[15px]',
  icon: 'h-10 w-10 justify-center',
}

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant
  size?: Size
  loading?: boolean
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = 'primary', size = 'md', loading, disabled, className, children, type = 'button', ...rest },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={cn(
        'inline-flex items-center justify-center gap-2 rounded-xs font-medium tracking-[0.01em] transition-colors duration-150 disabled:cursor-not-allowed',
        VARIANTS[variant],
        variant !== 'quiet' && SIZES[size],
        className,
      )}
      {...rest}
    >
      {loading ? <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden /> : null}
      {children}
    </button>
  )
})
