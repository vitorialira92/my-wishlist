import type { Metadata } from 'next'
import { Download } from 'lucide-react'
import { PageHeader, Panel } from '@/features/admin/components/page-header'
import { ImportPanel } from '@/features/admin/components/import-panel'

export const metadata: Metadata = { title: 'Backup' }

const EXPORTS = [
  { kind: 'products', label: 'Produtos', format: 'CSV' },
  { kind: 'buyers', label: 'Compradores', format: 'CSV, sem códigos completos' },
  { kind: 'purchases', label: 'Histórico de compras', format: 'CSV' },
  { kind: 'links', label: 'Links e preços', format: 'CSV' },
  { kind: 'backup', label: 'Backup completo', format: 'JSON, todas as tabelas' },
]

export default function BackupPage() {
  return (
    <>
      <PageHeader
        title="Backup"
        description="Baixe seus dados quando quiser. Os arquivos abrem no Excel e no Google Planilhas com acentos corretos."
      />
      <div className="grid gap-6 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)]">
        <Panel title="Exportar">
          <ul className="divide-y divide-sand">
            {EXPORTS.map((e) => (
              <li key={e.kind}>
                <a href={`/api/admin/export/${e.kind}`} className="flex min-h-12 items-center justify-between gap-3 py-2 hover:text-wine" download>
                  <span>
                    <span className="block text-[15px] font-medium">{e.label}</span>
                    <span className="text-[12px] text-stone">{e.format}</span>
                  </span>
                  <Download className="h-4 w-4 shrink-0" aria-hidden />
                </a>
              </li>
            ))}
          </ul>
        </Panel>
        <Panel title="Importar produtos">
          <ImportPanel />
        </Panel>
      </div>
    </>
  )
}
