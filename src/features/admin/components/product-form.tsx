'use client'

import { useRouter } from 'next/navigation'
import { useMemo, useState, type FormEvent, type ReactNode } from 'react'
import { Plus, Trash2 } from 'lucide-react'
import type { Category, Product, StoreId } from '@/types/domain'
import { STORE_LIST, detectStoreFromUrl } from '@/lib/stores'
import { formatDateTime } from '@/lib/format'
import { cn } from '@/lib/cn'
import { Button } from '@/components/ui/button'
import { Field, Input, Select, Textarea } from '@/components/ui/field'
import { Notice } from '@/components/ui/misc'
import { ProductImage } from '@/components/wishlist/product-image'
import { useAdminAction } from '@/hooks/use-admin-action'
import { saveProductAction } from '../actions/products'

interface LinkDraft {
  key: string
  id: string | null
  url: string
  store: StoreId
  storeTouched: boolean
  currentPrice: string
  previousPrice: string
  outOfStock: boolean
  priceUpdatedAt?: string | null
}

const toText = (n: number | null | undefined) => (n === null || n === undefined ? '' : n.toFixed(2).replace('.', ','))
let counter = 0
const newKey = () => `new-${++counter}`

function Section({ title, description, children }: { title: string; description?: string; children: ReactNode }) {
  return (
    <section className="grid gap-4 border-t border-sand py-7 md:grid-cols-[220px_minmax(0,1fr)] md:gap-10">
      <div>
        <h2 className="font-serif text-[24px] leading-tight">{title}</h2>
        {description ? <p className="mt-1 text-[13px] text-taupe">{description}</p> : null}
      </div>
      <div className="flex flex-col gap-4">{children}</div>
    </section>
  )
}

interface ListOption {
  id: string
  name: string
  isActive: boolean
}

export function ProductForm({
  product,
  categories,
  lists = [],
  defaultListId = null,
}: {
  product: Product | null
  categories: Category[]
  lists?: ListOption[]
  defaultListId?: string | null
}) {
  const router = useRouter()
  const { run, isPending } = useAdminAction()
  const [name, setName] = useState(product?.name ?? '')
  const [description, setDescription] = useState(product?.description ?? '')
  const [imageUrl, setImageUrl] = useState(product?.imageUrl ?? '')
  const [listId, setListId] = useState(product ? (product.listId ?? '') : (defaultListId ?? ''))
  const [categoryId, setCategoryId] = useState(product?.categoryId ?? '')
  const [subcategoryId, setSubcategoryId] = useState(product?.subcategoryId ?? '')
  const [referencePrice, setReferencePrice] = useState(toText(product?.referencePrice))
  const [status, setStatus] = useState<'available' | 'unavailable'>(product?.status ?? 'available')
  const [links, setLinks] = useState<LinkDraft[]>(
    product?.links.map((l) => ({
      key: l.id,
      id: l.id,
      url: l.url,
      store: l.store,
      storeTouched: true,
      currentPrice: toText(l.currentPrice),
      previousPrice: toText(l.previousPrice),
      outOfStock: l.availability === 'out_of_stock',
      priceUpdatedAt: l.priceUpdatedAt,
    })) ?? [],
  )
  const [errors, setErrors] = useState<Record<string, string[] | undefined>>({})

  const subcategories = useMemo(() => categories.find((c) => c.id === categoryId)?.subcategories ?? [], [categories, categoryId])

  function updateLink(key: string, patch: Partial<LinkDraft>) {
    setLinks((ls) => ls.map((l) => (l.key === key ? { ...l, ...patch } : l)))
  }

  function addLink() {
    setLinks((ls) => [...ls, { key: newKey(), id: null, url: '', store: 'other', storeTouched: false, currentPrice: '', previousPrice: '', outOfStock: false }])
  }

  async function submit(e: FormEvent) {
    e.preventDefault()
    setErrors({})
    const payload = {
      name,
      description,
      imageUrl,
      listId: listId || null,
      categoryId: categoryId || null,
      subcategoryId: subcategoryId || null,
      referencePrice,
      status,
      links: links
        .filter((l) => l.url.trim() || l.id)
        .map((l) => ({ id: l.id, url: l.url, store: l.store, currentPrice: l.currentPrice, previousPrice: l.previousPrice, outOfStock: l.outOfStock })),
    }
    const result = await run('save', () => saveProductAction(product?.id ?? null, payload))
    if (!result.ok) {
      setErrors(result.fieldErrors ?? {})
      return
    }
    if (!product) router.replace(`/admin/produtos/${result.data.id}`)
  }

  const err = (k: string) => errors[k]

  return (
    <form onSubmit={submit} noValidate>
      <Section title="Informações" description="Nome e descrição aparecem na vitrine.">
        <Field label="Nome do produto" error={err('name')}>
          {(p) => <Input {...p} value={name} onChange={(e) => setName(e.target.value)} maxLength={160} required />}
        </Field>
        <Field label="Descrição (opcional)" hint="Cor, tamanho, versão preferida..." error={err('description')}>
          {(p) => <Textarea {...p} value={description} onChange={(e) => setDescription(e.target.value)} maxLength={2000} />}
        </Field>
      </Section>

      <Section title="Imagem" description="Cole o endereço da foto do produto (copie a imagem da loja com o botão direito).">
        <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_120px]">
          <Field label="URL da imagem" hint="Precisa começar com https://" error={err('imageUrl')}>
            {(p) => <Input {...p} value={imageUrl} onChange={(e) => setImageUrl(e.target.value.trim())} inputMode="url" placeholder="https://..." />}
          </Field>
          <div className="aspect-[4/5] w-full max-w-[120px] overflow-hidden rounded-xs bg-linen" aria-label="Prévia da imagem">
            <ProductImage key={imageUrl} src={imageUrl.startsWith('https://') ? imageUrl : null} alt="" className="p-2" />
          </div>
        </div>
      </Section>

      <Section
        title="Lista"
        description="A lista principal é aberta para quem tem o link. As listas privadas pedem senha."
      >
        <Field label="Em qual lista este presente aparece" error={err('listId')}>
          {(p) => (
            <Select {...p} value={listId} onChange={(e) => setListId(e.target.value)}>
              <option value="">Lista principal (pública)</option>
              {lists.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.name} (privada{l.isActive ? '' : ', desativada'})
                </option>
              ))}
            </Select>
          )}
        </Field>
      </Section>

      <Section title="Categoria">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Categoria" error={err('categoryId')}>
            {(p) => (
              <Select
                {...p}
                value={categoryId}
                onChange={(e) => {
                  setCategoryId(e.target.value)
                  setSubcategoryId('')
                }}
              >
                <option value="">Sem categoria</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </Select>
            )}
          </Field>
          <Field label="Subcategoria" error={err('subcategoryId')}>
            {(p) => (
              <Select {...p} value={subcategoryId} onChange={(e) => setSubcategoryId(e.target.value)} disabled={!categoryId || subcategories.length === 0}>
                <option value="">{categoryId ? 'Nenhuma' : 'Escolha a categoria'}</option>
                {subcategories.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </Select>
            )}
          </Field>
        </div>
      </Section>

      <Section
        title="Onde comprar"
        description="Um ou mais links de lojas, com o preço que você vê na loja. A loja é reconhecida pela URL."
      >
        {links.length === 0 ? <p className="text-[14px] text-taupe">Nenhum link ainda.</p> : null}
        {links.map((l, i) => (
          <div key={l.key} className="rounded-xs border border-sand bg-white/50 p-4">
            <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_170px]">
              <Field label={`Link ${i + 1}`} error={err(`links.${i}.url`)}>
                {(p) => (
                  <Input
                    {...p}
                    value={l.url}
                    inputMode="url"
                    placeholder="https://www.amazon.com.br/..."
                    onChange={(e) => {
                      const url = e.target.value.trim()
                      updateLink(l.key, { url, ...(l.storeTouched ? {} : { store: detectStoreFromUrl(url) }) })
                    }}
                  />
                )}
              </Field>
              <Field label="Loja">
                {(p) => (
                  <Select {...p} value={l.store} onChange={(e) => updateLink(l.key, { store: e.target.value as StoreId, storeTouched: true })}>
                    {STORE_LIST.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </Select>
                )}
              </Field>
            </div>
            <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-[160px_160px_minmax(0,1fr)] sm:items-end">
              <Field label="Preço atual (R$)" error={err(`links.${i}.currentPrice`)}>
                {(p) => <Input {...p} inputMode="decimal" value={l.currentPrice} onChange={(e) => updateLink(l.key, { currentPrice: e.target.value })} placeholder="0,00" />}
              </Field>
              <Field label="Preço anterior (R$)" error={err(`links.${i}.previousPrice`)}>
                {(p) => <Input {...p} inputMode="decimal" value={l.previousPrice} onChange={(e) => updateLink(l.key, { previousPrice: e.target.value })} placeholder="opcional" />}
              </Field>
              <div className="col-span-2 flex justify-end sm:col-span-1">
                <Button variant="ghost" size="sm" onClick={() => setLinks((ls) => ls.filter((x) => x.key !== l.key))}>
                  <Trash2 className="h-4 w-4" aria-hidden />
                  Remover link
                </Button>
              </div>
            </div>
            <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
              <label className="flex min-h-9 cursor-pointer items-center gap-2 text-[13px]">
                <input
                  type="checkbox"
                  checked={l.outOfStock}
                  onChange={(e) => updateLink(l.key, { outOfStock: e.target.checked })}
                  className="h-4 w-4 accent-wine"
                />
                Esgotado nesta loja
              </label>
              {l.priceUpdatedAt ? <p className="text-[12px] text-stone">Preço atualizado em {formatDateTime(l.priceUpdatedAt)}</p> : null}
            </div>
          </div>
        ))}
        {err('links') ? <p className="text-[13px] text-wine">{err('links')?.[0]}</p> : null}
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" size="sm" onClick={addLink} disabled={links.length >= 10}>
            <Plus className="h-4 w-4" aria-hidden />
            Adicionar link
          </Button>
        </div>
        <p className="text-[12px] text-stone">Atualize os preços aqui quando mudarem na loja. A vitrine avisa que os valores podem não incluir frete.</p>
      </Section>

      <Section title="Disponibilidade" description="Use “Indisponível” para pausar um item sem apagá-lo.">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Preço de referência (opcional)" hint="Usado quando nenhuma loja tem preço." error={err('referencePrice')}>
            {(p) => <Input {...p} inputMode="decimal" value={referencePrice} onChange={(e) => setReferencePrice(e.target.value)} placeholder="0,00" />}
          </Field>
          <fieldset className="flex flex-col gap-1.5">
            <legend className="mb-1.5 text-[13px] font-medium text-taupe">Status</legend>
            {(['available', 'unavailable'] as const).map((s) => (
              <label key={s} className={cn('flex min-h-10 cursor-pointer items-center gap-3 text-[15px]')}>
                <input type="radio" name="status" checked={status === s} onChange={() => setStatus(s)} className="h-[18px] w-[18px] accent-wine" />
                {s === 'available' ? 'Disponível na vitrine' : 'Indisponível (pausado)'}
              </label>
            ))}
          </fieldset>
        </div>
        {product?.reservedAt ? (
          <Notice tone="wine" title="Este produto já foi comprado">
            Para liberar de novo, desfaça a reserva em Compras.
          </Notice>
        ) : null}
      </Section>

      <div className="sticky bottom-0 -mx-4 flex justify-end gap-2 border-t border-sand bg-ivory/95 px-4 py-3 backdrop-blur-sm sm:-mx-8 sm:px-8">
        <Button variant="ghost" onClick={() => router.push('/admin/produtos')}>
          Voltar
        </Button>
        <Button type="submit" size="lg" loading={isPending('save')}>
          {product ? 'Salvar alterações' : 'Cadastrar produto'}
        </Button>
      </div>
    </form>
  )
}
