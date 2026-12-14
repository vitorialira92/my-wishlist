import { importRowSchema, type ImportRow } from '@/schemas'
import { normalizeText } from './filters'
import { parseCsv } from './csv'

/** Cabeçalhos aceitos (português ou inglês) → campo interno. */
const HEADER_ALIASES: Record<string, keyof ImportRow> = {
  nome: 'name',
  name: 'name',
  produto: 'name',
  descricao: 'description',
  descrição: 'description',
  description: 'description',
  imagem: 'image_url',
  image_url: 'image_url',
  imagem_url: 'image_url',
  categoria: 'category',
  category: 'category',
  subcategoria: 'subcategory',
  subcategory: 'subcategory',
  preco_referencia: 'reference_price',
  preço_referência: 'reference_price',
  reference_price: 'reference_price',
  preco: 'reference_price',
  status: 'status',
  links: 'links',
  link: 'links',
  lista: 'list',
  list: 'list',
}

export interface ExistingProductRef {
  id: string
  name: string
  listId?: string | null
}
export interface ListRef {
  id: string
  name: string
  slug: string
}
export interface CategoryRef {
  id: string
  name: string
  subcategories: { id: string; name: string }[]
}

export interface PreviewRow {
  line: number
  ok: boolean
  errors: string[]
  data: ImportRow | null
  /** lista de destino (null = lista principal) */
  listId: string | null
  duplicateOf: string | null
  newCategory: boolean
  newSubcategory: boolean
}

export interface ImportPreview {
  rows: PreviewRow[]
  fileErrors: string[]
  summary: { total: number; valid: number; invalid: number; duplicates: number; newCategories: string[] }
}

export const MAX_IMPORT_ROWS = 500

export function buildImportPreview(
  csvText: string,
  existing: ExistingProductRef[],
  categories: CategoryRef[],
  lists: ListRef[] = [],
): ImportPreview {
  const parsed = parseCsv(csvText)
  const fileErrors = [...parsed.errors]
  const mappedHeaders = parsed.headers.map((h) => HEADER_ALIASES[h])
  if (!mappedHeaders.includes('name')) fileErrors.push('O arquivo precisa ter a coluna "nome".')
  if (parsed.rows.length > MAX_IMPORT_ROWS) fileErrors.push(`Máximo de ${MAX_IMPORT_ROWS} linhas por importação.`)

  const keyOf = (listId: string | null | undefined, name: string) => `${listId ?? 'main'}::${normalizeText(name)}`
  const byName = new Map(existing.map((p) => [keyOf(p.listId, p.name), p.id]))
  const listByRef = new Map<string, string>()
  for (const l of lists) {
    listByRef.set(normalizeText(l.name), l.id)
    listByRef.set(l.slug.toLowerCase(), l.id)
  }
  const catByName = new Map(categories.map((c) => [normalizeText(c.name), c]))
  const seenInFile = new Set<string>()
  const newCategories = new Set<string>()

  const rows: PreviewRow[] = parsed.rows.slice(0, MAX_IMPORT_ROWS).map((raw, i) => {
    const record: Record<string, string> = {}
    for (const [header, value] of Object.entries(raw)) {
      const field = HEADER_ALIASES[header]
      if (field && record[field] === undefined) record[field] = value
    }
    const line = i + 2
    const result = importRowSchema.safeParse(record)
    if (!result.success) {
      return {
        line,
        ok: false,
        errors: result.error.issues.map((e) => `${e.path.join('.') || 'linha'}: ${e.message}`),
        data: null,
        listId: null,
        duplicateOf: null,
        newCategory: false,
        newSubcategory: false,
      }
    }
    const data = result.data
    const errors: string[] = []
    let listId: string | null = null
    if (data.list && !['principal', 'lista principal', 'publica', 'main'].includes(normalizeText(data.list))) {
      listId = listByRef.get(normalizeText(data.list)) ?? listByRef.get(data.list.toLowerCase()) ?? null
      if (!listId) errors.push(`Lista "${data.list}" não encontrada. Crie a lista antes ou deixe a coluna vazia.`)
    }
    const key = keyOf(listId, data.name)
    if (seenInFile.has(key)) errors.push('Nome repetido dentro do próprio arquivo.')
    seenInFile.add(key)
    if (data.subcategory && !data.category) errors.push('Subcategoria informada sem categoria.')

    const cat = data.category ? catByName.get(normalizeText(data.category)) : undefined
    const newCategory = Boolean(data.category && !cat)
    if (newCategory && data.category) newCategories.add(data.category)
    const newSubcategory = Boolean(
      data.subcategory && (!cat || !cat.subcategories.some((s) => normalizeText(s.name) === normalizeText(data.subcategory ?? ''))),
    )
    return {
      line,
      ok: errors.length === 0,
      errors,
      data,
      listId,
      duplicateOf: byName.get(key) ?? null,
      newCategory,
      newSubcategory,
    }
  })

  const valid = rows.filter((r) => r.ok).length
  return {
    rows,
    fileErrors,
    summary: {
      total: rows.length,
      valid,
      invalid: rows.length - valid,
      duplicates: rows.filter((r) => r.ok && r.duplicateOf).length,
      newCategories: [...newCategories],
    },
  }
}
