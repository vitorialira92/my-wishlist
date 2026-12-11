import type { Metadata } from 'next'
import { listCategories, productCountByCategory } from '@/services/catalog.service'
import { PageHeader } from '@/features/admin/components/page-header'
import { CategoryManager } from '@/features/admin/components/category-manager'

export const metadata: Metadata = { title: 'Categorias' }
export const dynamic = 'force-dynamic'

export default async function CategoriesPage() {
  const [categories, counts] = await Promise.all([listCategories(), productCountByCategory()])
  return (
    <>
      <PageHeader
        title="Categorias"
        description="Organizam os filtros da vitrine. A ordem definida aqui é a ordem em que aparecem para os convidados."
      />
      <CategoryManager categories={categories} counts={Object.fromEntries(counts)} />
    </>
  )
}
