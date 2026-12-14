import type { Metadata } from 'next'
import { listReservations } from '@/services/reservations.service'
import { listAuditLogs } from '@/services/audit.service'
import { PageHeader, Panel } from '@/features/admin/components/page-header'
import { ReservationList } from '@/features/admin/components/reservation-list'
import { formatDateTime } from '@/lib/format'

export const metadata: Metadata = { title: 'Compras' }
export const dynamic = 'force-dynamic'

const ACTIONS: Record<string, string> = {
  'reservation.created': 'Presente marcado como comprado',
  'reservation.released': 'Compra desfeita',
  'product.created': 'Produto cadastrado',
  'product.updated': 'Produto editado',
  'product.deleted': 'Produto excluído',
  'product.duplicated': 'Produto duplicado',
  'product.status': 'Disponibilidade alterada',
  'buyer.created': 'Comprador cadastrado',
  'buyer.code_rotated': 'Código de comprador trocado',
  'buyer.code_revealed': 'Código de comprador revelado',
  'buyer.activated': 'Comprador reativado',
  'buyer.deactivated': 'Comprador desativado',
  'buyer.deleted': 'Comprador excluído',
  'category.created': 'Categoria criada',
  'category.deleted': 'Categoria excluída',
  'subcategory.deleted': 'Subcategoria excluída',
  'settings.updated': 'Configurações alteradas',
  'address.updated': 'Endereço alterado',
  'price.manual': 'Preço manual alterado',
  'import.products': 'Importação de produtos',
  'export.downloaded': 'Exportação baixada',
  'list.created': 'Lista privada criada',
  'list.updated': 'Lista privada editada',
  'list.password_changed': 'Senha de lista privada trocada',
  'list.activated': 'Lista privada reativada',
  'list.deactivated': 'Lista privada desativada',
  'list.deleted': 'Lista privada excluída',
  'admin.login': 'Acesso ao painel',
}

export default async function PurchasesPage() {
  const [reservations, logs] = await Promise.all([listReservations(true), listAuditLogs(40)])
  return (
    <>
      <PageHeader title="Compras" description="Quem comprou o quê, e quando. Só você vê esta página." />
      <ReservationList reservations={reservations} />
      <div className="mt-10">
        <Panel title="Registro de atividades">
          <ul className="divide-y divide-sand text-[14px]">
            {logs.map((l) => (
              <li key={l.id} className="flex flex-wrap justify-between gap-2 py-2">
                <span>
                  {ACTIONS[l.action] ?? l.action}
                  {typeof l.details.name === 'string' ? <span className="text-taupe">: {l.details.name}</span> : null}
                  {typeof l.details.reason === 'string' && l.details.reason ? <span className="text-taupe"> (motivo: {l.details.reason})</span> : null}
                </span>
                <span className="text-[12px] text-stone tabular">{formatDateTime(l.createdAt)}</span>
              </li>
            ))}
          </ul>
        </Panel>
      </div>
    </>
  )
}
