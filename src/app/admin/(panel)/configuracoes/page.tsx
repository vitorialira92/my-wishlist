import type { Metadata } from 'next'
import Link from 'next/link'
import { getSettings } from '@/services/settings.service'
import { PageHeader } from '@/features/admin/components/page-header'
import { SettingsForm } from '@/features/admin/components/settings-form'

export const metadata: Metadata = { title: 'Configurações' }
export const dynamic = 'force-dynamic'

export default async function SettingsPage() {
  const settings = await getSettings()
  return (
    <>
      <PageHeader
        title="Configurações"
        description={
          <>
            Textos e preferências da página pública. O endereço fica em{' '}
            <Link href="/admin/endereco" className="underline underline-offset-4">
              Endereço
            </Link>
            .
          </>
        }
      />
      <SettingsForm settings={settings} />
      <p className="mt-10 max-w-2xl border-t border-sand pt-5 text-[13px] text-stone">
        O código administrativo não é editado aqui por segurança: ele vive na variável de ambiente ADMIN_ACCESS_CODE da Vercel. Ao trocá-lo e
        reimplantar, todas as sessões abertas são encerradas.
      </p>
    </>
  )
}
