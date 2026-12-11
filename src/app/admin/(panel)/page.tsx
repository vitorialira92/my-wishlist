import Link from 'next/link'
import { getDashboard } from '@/services/dashboard.service'
import { formatBRL, formatDateTime } from '@/lib/format'
import { PageHeader, Panel } from '@/features/admin/components/page-header'

export const dynamic = 'force-dynamic'

export default async function DashboardPage() {
  const d = await getDashboard()
  const maxCat = Math.max(1, ...d.byCategory.map((c) => c.total))
  const tiles = [
    { label: 'Produtos na lista', value: d.totals.products },
    { label: 'Disponíveis', value: d.totals.available },
    { label: 'Comprados', value: d.totals.purchased },
    { label: 'Compradores', value: d.totals.buyers, note: `${d.totals.activeBuyers} ativos` },
  ]

  return (
    <>
      <PageHeader title="Visão geral" description="O estado da lista agora, sem precisar abrir cada seção." />

      <dl className="grid grid-cols-2 border-t border-l border-sand lg:grid-cols-4">
        {tiles.map((t) => (
          <div key={t.label} className="border-r border-b border-sand px-4 py-5 sm:px-5">
            <dt className="text-[13px] text-taupe">{t.label}</dt>
            <dd className="mt-1 font-serif text-[44px] leading-none tabular">{t.value}</dd>
            {t.note ? <dd className="mt-1 text-[12px] text-stone">{t.note}</dd> : null}
          </div>
        ))}
      </dl>

      <p className="mt-4 text-[15px]">
        Valor aproximado dos presentes disponíveis: <strong className="tabular">{formatBRL(d.availableValue)}</strong>
        {d.withoutPrice > 0 ? <span className="text-taupe"> ({d.withoutPrice} sem preço informado)</span> : null}
      </p>

      <div className="mt-8 grid gap-6 lg:grid-cols-2">
        <Panel title="Por categoria">
          {d.byCategory.length === 0 ? (
            <p className="text-sm text-taupe">Nenhum produto cadastrado.</p>
          ) : (
            <ul className="flex flex-col gap-3">
              {d.byCategory.map((c) => (
                <li key={c.id}>
                  <div className="flex justify-between text-[14px]">
                    <span>{c.name}</span>
                    <span className="tabular text-taupe">
                      {c.total} ({c.purchased} comprados)
                    </span>
                  </div>
                  <div className="mt-1 h-2 bg-linen" aria-hidden>
                    <div className="relative h-full bg-sand" style={{ width: `${(c.total / maxCat) * 100}%` }}>
                      <div className="absolute inset-y-0 left-0 bg-wine" style={{ width: `${c.total ? (c.purchased / c.total) * 100 : 0}%` }} />
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <Panel
          title="Últimas compras"
          actions={
            <Link href="/admin/compras" className="text-[13px] font-medium underline underline-offset-4">
              Ver todas
            </Link>
          }
        >
          {d.recent.length === 0 ? (
            <p className="text-sm text-taupe">Ninguém marcou presentes como comprados ainda.</p>
          ) : (
            <ul className="divide-y divide-sand">
              {d.recent.map((r) => (
                <li key={r.id} className="flex items-baseline justify-between gap-3 py-2.5 text-[14px]">
                  <span className="min-w-0">
                    <span className="font-medium">{r.productName}</span>
                    <span className="block text-[13px] text-taupe">por {r.buyerName}</span>
                  </span>
                  <span className="shrink-0 text-[12px] text-stone tabular">{formatDateTime(r.createdAt)}</span>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>

    </>
  )
}
