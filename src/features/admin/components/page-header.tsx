import type { ReactNode } from 'react'

export function PageHeader({ title, description, actions }: { title: string; description?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="mb-8 flex flex-col gap-4 border-b border-sand pb-6 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h1 className="font-serif text-[40px] leading-none font-medium sm:text-[48px]">{title}</h1>
        {description ? <p className="mt-3 max-w-[64ch] text-[15px] text-taupe">{description}</p> : null}
      </div>
      {actions ? <div className="flex flex-wrap gap-2">{actions}</div> : null}
    </div>
  )
}

export function Panel({ title, children, actions }: { title?: string; children: ReactNode; actions?: ReactNode }) {
  return (
    <section className="rounded-xs border border-sand bg-white/50">
      {title ? (
        <div className="flex items-center justify-between gap-3 border-b border-sand px-4 py-3 sm:px-5">
          <h2 className="font-serif text-[22px]">{title}</h2>
          {actions}
        </div>
      ) : null}
      <div className="p-4 sm:p-5">{children}</div>
    </section>
  )
}
