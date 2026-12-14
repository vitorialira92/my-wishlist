import Link from 'next/link'
import type { Metadata } from 'next'
import { LockKeyhole, Plus } from 'lucide-react'
import { listProducts } from '@/services/products.service'
import { listCategories } from '@/services/catalog.service'
import { listPrivateLists } from '@/services/lists.service'
import { PageHeader } from '@/features/admin/components/page-header'
import { ProductList } from '@/features/admin/components/product-list'
import { cn } from '@/lib/cn'

export const metadata: Metadata = { title: 'Produtos' }
export const dynamic = 'force-dynamic'

/** ?lista=principal (padrão) | <id da lista privada> | todas */
export default async function ProductsPage({ searchParams }: { searchParams: Promise<{ lista?: string }> }) {
  const [{ lista }, categories, lists] = await Promise.all([searchParams, listCategories(), listPrivateLists()])
  const selected = lista === 'todas' ? 'todas' : lists.some((l) => l.id === lista) ? (lista as string) : 'principal'
  const products = await listProducts(selected === 'todas' ? undefined : { listId: selected === 'principal' ? null : selected })
  const listNames = Object.fromEntries(lists.map((l) => [l.id, l.name]))
  const selectedPrivate = lists.find((l) => l.id === selected)

  const tabs = [
    { id: 'principal', label: 'Lista principal', private: false },
    ...lists.map((l) => ({ id: l.id, label: l.name, private: true })),
    ...(lists.length > 0 ? [{ id: 'todas', label: 'Todas', private: false }] : []),
  ]

  return (
    <>
      <PageHeader
        title="Produtos"
        description={
          selectedPrivate
            ? `Presentes da lista privada “${selectedPrivate.name}”. A ordem aqui é a ordem dessa lista em “Em destaque”.`
            : 'Cadastre, edite e ordene os presentes. A ordem aqui é a ordem da vitrine em “Em destaque”.'
        }
        actions={
          <Link
            href={selectedPrivate ? `/admin/produtos/novo?lista=${selectedPrivate.id}` : '/admin/produtos/novo'}
            className="inline-flex min-h-11 items-center gap-2 rounded-xs bg-espresso px-5 text-sm font-medium text-ivory hover:bg-wine-dark"
          >
            <Plus className="h-4 w-4" aria-hidden />
            Novo produto
          </Link>
        }
      />
      {tabs.length > 1 ? (
        <nav aria-label="Filtrar por lista" className="-mt-3 mb-6 overflow-x-auto">
          <ul className="flex gap-1 border-b border-sand">
            {tabs.map((t) => (
              <li key={t.id}>
                <Link
                  href={t.id === 'principal' ? '/admin/produtos' : `/admin/produtos?lista=${t.id}`}
                  aria-current={selected === t.id ? 'page' : undefined}
                  className={cn(
                    '-mb-px inline-flex min-h-10 items-center gap-1.5 border-b-2 px-3 text-[14px] whitespace-nowrap',
                    selected === t.id ? 'border-espresso font-medium text-espresso' : 'border-transparent text-taupe hover:text-espresso',
                  )}
                >
                  {t.private ? <LockKeyhole className="h-3.5 w-3.5" aria-hidden /> : null}
                  {t.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      ) : null}
      <ProductList
        key={selected}
        products={products}
        categories={categories}
        reorderable={selected !== 'todas'}
        listNames={selected === 'todas' ? listNames : undefined}
      />
    </>
  )
}
