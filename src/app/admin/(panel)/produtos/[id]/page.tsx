import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { z } from 'zod'
import { getProduct } from '@/services/products.service'
import { listCategories } from '@/services/catalog.service'
import { listPrivateLists } from '@/services/lists.service'
import { getPriceHistory } from '@/services/prices.service'
import { PageHeader, Panel } from '@/features/admin/components/page-header'
import { ProductForm } from '@/features/admin/components/product-form'
import { formatBRL, formatDateTime } from '@/lib/format'
import { storeName } from '@/lib/stores'

export const metadata: Metadata = { title: 'Editar produto' }
export const dynamic = 'force-dynamic'

export default async function EditProductPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  if (!z.uuid().safeParse(id).success) notFound()
  const [product, categories, history, lists] = await Promise.all([getProduct(id), listCategories(), getPriceHistory(id), listPrivateLists()])
  if (!product) notFound()
  const linkStore = new Map(product.links.map((l) => [l.id, l.store]))
  const formKey = [product.updatedAt, ...product.links.map((l) => `${l.id}:${l.priceUpdatedAt}:${l.availability}`), product.listId ?? 'main'].join('|')

  return (
    <>
      <PageHeader title={product.name} description={`Cadastrado em ${formatDateTime(product.createdAt)}. Última alteração em ${formatDateTime(product.updatedAt)}.`} />
      <ProductForm key={formKey} product={product} categories={categories} lists={lists} />
      <div className="mt-10">
        <Panel title="Histórico de preços">
          {history.length === 0 ? (
            <p className="text-sm text-taupe">Sem registros ainda. Cada preço que você informar entra aqui.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[420px] text-left text-[14px]">
                <thead className="text-[12px] text-stone">
                  <tr>
                    <th className="py-2 font-medium">Data</th>
                    <th className="py-2 font-medium">Loja</th>
                    <th className="py-2 text-right font-medium">Preço</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-sand">
                  {history.map((h) => (
                    <tr key={h.id}>
                      <td className="py-2 tabular">{formatDateTime(h.recordedAt)}</td>
                      <td className="py-2">{linkStore.has(h.linkId) ? storeName(linkStore.get(h.linkId) ?? 'other') : 'Link removido'}</td>
                      <td className="py-2 text-right font-medium tabular">{formatBRL(h.price)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Panel>
      </div>
    </>
  )
}
