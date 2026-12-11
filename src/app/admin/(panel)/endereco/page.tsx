import type { Metadata } from 'next'
import { getAddress } from '@/services/settings.service'
import { PageHeader } from '@/features/admin/components/page-header'
import { AddressForm } from '@/features/admin/components/address-form'

export const metadata: Metadata = { title: 'Endereço' }
export const dynamic = 'force-dynamic'

export default async function AddressPage() {
  const address = await getAddress()
  return (
    <>
      <PageHeader
        title="Endereço de entrega"
        description="Um endereço para todos os presentes. Ele não aparece na página pública: só é mostrado a quem informa um código de comprador ativo."
      />
      <AddressForm address={address} />
    </>
  )
}
