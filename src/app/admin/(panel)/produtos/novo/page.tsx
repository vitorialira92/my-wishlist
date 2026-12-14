import type { Metadata } from 'next'
import { listCategories } from '@/services/catalog.service'
import { listPrivateLists } from '@/services/lists.service'
import { PageHeader } from '@/features/admin/components/page-header'
import { ProductForm } from '@/features/admin/components/product-form'

export const metadata: Metadata = { title: 'Novo produto' }
export const dynamic = 'force-dynamic'

export default async function NewProductPage({ searchParams }: { searchParams: Promise<{ lista?: string }> }) {
  const [{ lista }, categories, lists] = await Promise.all([searchParams, listCategories(), listPrivateLists()])
  const defaultListId = lists.some((l) => l.id === lista) ? (lista ?? null) : null
  return (
    <>
      <PageHeader title="Novo produto" description="Preencha as seções abaixo. Só o nome é obrigatório." />
      <ProductForm product={null} categories={categories} lists={lists} defaultListId={defaultListId} />
    </>
  )
}
