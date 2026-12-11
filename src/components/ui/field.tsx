import { forwardRef, useId, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react'
import { cn } from '@/lib/cn'

const control =
  'w-full rounded-xs border border-sand bg-white/70 px-3 py-2.5 text-[15px] text-espresso placeholder:text-stone/80 transition-colors focus:border-espresso focus:bg-white focus:outline-none disabled:opacity-60 aria-[invalid=true]:border-wine'

export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(function Input(
  { className, ...rest },
  ref,
) {
  return <input ref={ref} className={cn(control, 'min-h-11', className)} {...rest} />
})

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaHTMLAttributes<HTMLTextAreaElement>>(function Textarea(
  { className, ...rest },
  ref,
) {
  return <textarea ref={ref} className={cn(control, 'min-h-24 leading-relaxed', className)} {...rest} />
})

export const Select = forwardRef<HTMLSelectElement, SelectHTMLAttributes<HTMLSelectElement>>(function Select(
  { className, children, ...rest },
  ref,
) {
  return (
    <select
      ref={ref}
      className={cn(
        control,
        'min-h-11 appearance-none bg-[url("data:image/svg+xml,%3Csvg%20xmlns%3D%27http%3A//www.w3.org/2000/svg%27%20width%3D%2712%27%20height%3D%2712%27%20viewBox%3D%270%200%2024%2024%27%20fill%3D%27none%27%20stroke%3D%27%233a2620%27%20stroke-width%3D%272%27%3E%3Cpath%20d%3D%27m6%209%206%206%206-6%27/%3E%3C/svg%3E")] bg-[length:12px] bg-[right_0.85rem_center] bg-no-repeat pr-9',
        className,
      )}
      {...rest}
    >
      {children}
    </select>
  )
})

interface FieldProps {
  label: ReactNode
  hint?: ReactNode
  error?: string | string[]
  children: (props: { id: string; 'aria-describedby'?: string; 'aria-invalid'?: boolean }) => ReactNode
  className?: string
}

/** Label + controle + dica/erro com IDs acessíveis. */
export function Field({ label, hint, error, children, className }: FieldProps) {
  const id = useId()
  const errorText = Array.isArray(error) ? error[0] : error
  const describedBy = errorText ? `${id}-error` : hint ? `${id}-hint` : undefined
  return (
    <div className={cn('flex flex-col gap-1.5', className)}>
      <label htmlFor={id} className="text-[13px] font-medium text-taupe">
        {label}
      </label>
      {children({ id, 'aria-describedby': describedBy, 'aria-invalid': errorText ? true : undefined })}
      {errorText ? (
        <p id={`${id}-error`} className="text-[13px] text-wine" role="alert">
          {errorText}
        </p>
      ) : hint ? (
        <p id={`${id}-hint`} className="text-[13px] text-stone">
          {hint}
        </p>
      ) : null}
    </div>
  )
}

export function Checkbox({
  checked,
  onChange,
  label,
  description,
  className,
  id,
}: {
  checked: boolean
  onChange: (checked: boolean) => void
  label: ReactNode
  description?: ReactNode
  className?: string
  id?: string
}) {
  const auto = useId()
  const inputId = id ?? auto
  return (
    <label htmlFor={inputId} className={cn('flex cursor-pointer items-start gap-3 py-1', className)}>
      <input
        id={inputId}
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="mt-0.5 h-5 w-5 shrink-0 cursor-pointer accent-wine"
      />
      <span className="flex flex-col">
        <span className="text-[15px] text-espresso">{label}</span>
        {description ? <span className="text-[13px] text-stone">{description}</span> : null}
      </span>
    </label>
  )
}
