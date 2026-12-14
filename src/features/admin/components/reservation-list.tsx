'use client'

import { useState } from 'react'
import { ExternalLink, Undo2 } from 'lucide-react'
import type { ReservationRecord } from '@/types/domain'
import { useAdminAction } from '@/hooks/use-admin-action'
import { formatDateTime } from '@/lib/format'
import { storeName } from '@/lib/stores'
import { Button } from '@/components/ui/button'
import { Field, Textarea } from '@/components/ui/field'
import { Dialog } from '@/components/ui/dialog'
import { Badge, Notice } from '@/components/ui/misc'
import { releaseReservationAction } from '../actions/misc'

export function ReservationList({ reservations }: { reservations: ReservationRecord[] }) {
  const { run, isPending } = useAdminAction()
  const [target, setTarget] = useState<ReservationRecord | null>(null)
  const [reason, setReason] = useState('')
  const [showReleased, setShowReleased] = useState(false)

  const list = reservations.filter((r) => showReleased || !r.releasedAt)
  const releasedCount = reservations.filter((r) => r.releasedAt).length

  return (
    <>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <p className="text-[14px] text-taupe">
          {reservations.length - releasedCount} {reservations.length - releasedCount === 1 ? 'compra ativa' : 'compras ativas'}
        </p>
        {releasedCount > 0 ? (
          <label className="flex items-center gap-2 text-[14px]">
            <input type="checkbox" checked={showReleased} onChange={(e) => setShowReleased(e.target.checked)} className="h-4 w-4 accent-wine" />
            Mostrar reservas desfeitas ({releasedCount})
          </label>
        ) : null}
      </div>

      {list.length === 0 ? (
        <div className="border border-dashed border-sand px-6 py-14 text-center">
          <p className="font-serif text-3xl">Nenhuma compra registrada</p>
          <p className="mt-2 text-[15px] text-taupe">Quando alguém marcar um presente, aparece aqui com o nome e a data.</p>
        </div>
      ) : (
        <div className="overflow-x-auto border-y border-sand">
          <table className="w-full min-w-[680px] text-left text-[14px]">
            <thead className="text-[12px] text-stone">
              <tr className="border-b border-sand">
                <th className="py-2.5 pr-3 font-medium">Produto</th>
                <th className="py-2.5 pr-3 font-medium">Comprador</th>
                <th className="py-2.5 pr-3 font-medium">Data e hora</th>
                <th className="py-2.5 pr-3 font-medium">Links</th>
                <th className="py-2.5 text-right font-medium">Ação</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-sand">
              {list.map((r) => (
                <tr key={r.id} className={r.releasedAt ? 'text-stone' : ''}>
                  <td className="py-3 pr-3">
                    <span className="font-medium">{r.productName}</span>
                    {r.listName ? <span className="block text-[12px] text-stone">Lista privada: {r.listName}</span> : null}
                  </td>
                  <td className="py-3 pr-3">{r.buyerName}</td>
                  <td className="py-3 pr-3 tabular">{formatDateTime(r.createdAt)}</td>
                  <td className="py-3 pr-3">
                    <span className="flex flex-wrap gap-x-3">
                      {r.links.map((l) => (
                        <a key={l.url} href={l.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 underline decoration-sand underline-offset-4 hover:decoration-espresso">
                          {storeName(l.store)} <ExternalLink className="h-3 w-3" aria-hidden />
                        </a>
                      ))}
                    </span>
                  </td>
                  <td className="py-3 text-right">
                    {r.releasedAt ? (
                      <span className="flex flex-col items-end">
                        <Badge tone="muted">Desfeita em {formatDateTime(r.releasedAt)}</Badge>
                        {r.releasedReason ? <span className="mt-1 text-[12px]">{r.releasedReason}</span> : null}
                      </span>
                    ) : (
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => {
                          setReason('')
                          setTarget(r)
                        }}
                      >
                        <Undo2 className="h-4 w-4" aria-hidden />
                        Desfazer
                      </Button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Dialog open={Boolean(target)} onOpenChange={(o) => !o && setTarget(null)} title="Desfazer esta compra?" size="sm">
        <div className="flex flex-col gap-4">
          <Notice tone="ochre">
            “{target?.productName}” volta a ficar disponível para todos. A compra de {target?.buyerName} fica registrada no histórico como desfeita.
          </Notice>
          <Field label="Motivo (opcional)" hint="Fica só no registro administrativo.">
            {(p) => <Textarea {...p} value={reason} onChange={(e) => setReason(e.target.value)} maxLength={300} className="min-h-16" />}
          </Field>
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setTarget(null)}>
              Cancelar
            </Button>
            <Button
              variant="danger"
              loading={isPending('release')}
              onClick={async () => {
                if (!target) return
                const r = await run('release', () => releaseReservationAction(target.id, reason))
                if (r.ok) setTarget(null)
              }}
            >
              Desfazer compra
            </Button>
          </div>
        </div>
      </Dialog>
    </>
  )
}
