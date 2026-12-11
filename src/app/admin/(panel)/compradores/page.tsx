import type { Metadata } from 'next'
import { headers } from 'next/headers'
import { listBuyers } from '@/services/buyers.service'
import { PageHeader } from '@/features/admin/components/page-header'
import { BuyerManager } from '@/features/admin/components/buyer-manager'

export const metadata: Metadata = { title: 'Compradores' }
export const dynamic = 'force-dynamic'

async function siteUrl(): Promise<string> {
  if (process.env.NEXT_PUBLIC_SITE_URL) return process.env.NEXT_PUBLIC_SITE_URL
  const h = await headers()
  const host = h.get('x-forwarded-host') ?? h.get('host') ?? 'localhost:3000'
  const proto = h.get('x-forwarded-proto') ?? (host.startsWith('localhost') ? 'http' : 'https')
  return `${proto}://${host}`
}

export default async function BuyersPage() {
  const [buyers, url] = await Promise.all([listBuyers(), siteUrl()])
  return (
    <>
      <PageHeader
        title="Compradores"
        description="Só quem está aqui consegue marcar presentes como comprados e ver o endereço. Códigos ficam guardados com hash e criptografia."
      />
      <BuyerManager buyers={buyers} siteUrl={url} />
    </>
  )
}
