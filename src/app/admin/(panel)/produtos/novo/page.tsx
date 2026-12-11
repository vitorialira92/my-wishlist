import type { Metadata } from 'next'
import { listCategories } from '@/services/catalog.service'
import { PageHeader } from '@/features/admin/components/page-header'
import { ProductForm } from '@/features/admin/components/product-form'

export const metadata: Metadata = { title: 'Novo produto' }
export const dynamic = 'force-dynamic'

export default async function NewProductPage() {
  const categories = await listCategories()
  return (
    <>
      <PageHeader title="Novo produto" description="Preencha as seções abaixo. Só o nome é obrigatório." />
      <ProductForm product={null} categories={categories} />
    </>
  )
}
