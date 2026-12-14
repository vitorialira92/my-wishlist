import type { Metadata } from 'next'
import { headers } from 'next/headers'
import { listPrivateLists } from '@/services/lists.service'
import { PageHeader } from '@/features/admin/components/page-header'
import { ListManager } from '@/features/admin/components/list-manager'

export const metadata: Metadata = { title: 'Listas privadas' }
export const dynamic = 'force-dynamic'

async function siteUrl(): Promise<string> {
  if (process.env.NEXT_PUBLIC_SITE_URL) return process.env.NEXT_PUBLIC_SITE_URL.replace(/\/$/, '')
  const h = await headers()
  const host = h.get('x-forwarded-host') ?? h.get('host') ?? 'localhost:3000'
  const proto = h.get('x-forwarded-proto') ?? (host.startsWith('localhost') ? 'http' : 'https')
  return `${proto}://${host}`
}

export default async function ListsPage() {
  const [lists, url] = await Promise.all([listPrivateLists(), siteUrl()])
  return (
    <>
      <PageHeader
        title="Listas privadas"
        description="Listas separadas da principal, cada uma com endereço e senha próprios. Os compradores e o endereço de entrega são os mesmos da lista principal."
      />
      <ListManager lists={lists} siteUrl={url} />
    </>
  )
}
