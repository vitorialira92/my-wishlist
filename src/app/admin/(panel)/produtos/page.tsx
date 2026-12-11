import Link from 'next/link'
import type { Metadata } from 'next'
import { Plus } from 'lucide-react'
import { listProducts } from '@/services/products.service'
import { listCategories } from '@/services/catalog.service'
import { PageHeader } from '@/features/admin/components/page-header'
import { ProductList } from '@/features/admin/components/product-list'

export const metadata: Metadata = { title: 'Produtos' }
export const dynamic = 'force-dynamic'

export default async function ProductsPage() {
  const [products, categories] = await Promise.all([listProducts(), listCategories()])
  return (
    <>
      <PageHeader
        title="Produtos"
        description="Cadastre, edite e ordene os presentes. A ordem aqui é a ordem da vitrine em “Em destaque”."
        actions={
          <Link
            href="/admin/produtos/novo"
            className="inline-flex min-h-11 items-center gap-2 rounded-xs bg-espresso px-5 text-sm font-medium text-ivory hover:bg-wine-dark"
          >
            <Plus className="h-4 w-4" aria-hidden />
            Novo produto
          </Link>
        }
      />
      <ProductList products={products} categories={categories} />
    </>
  )
}
