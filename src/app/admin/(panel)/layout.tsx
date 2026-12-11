import type { Metadata } from 'next'
import { requireAdminPage } from '@/services/auth.service'
import { AdminNav } from '@/features/admin/components/admin-nav'

export const metadata: Metadata = { title: { default: 'Painel', template: '%s · Painel' } }
export const dynamic = 'force-dynamic'

export default async function PanelLayout({ children }: { children: React.ReactNode }) {
  await requireAdminPage()
  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[232px_minmax(0,1fr)]">
      <AdminNav />
      <main className="mx-auto w-full max-w-[1180px] px-4 pt-6 pb-20 sm:px-8 lg:pt-10">{children}</main>
    </div>
  )
}
