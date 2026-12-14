import { z } from 'zod'
import { STORE_IDS } from '@/types/domain'
import { parseMoney } from '@/lib/format'

const trimmed = (max: number, label: string) =>
  z.string().trim().max(max, { error: `${label}: no máximo ${max} caracteres` })

const requiredText = (max: number, label: string) =>
  trimmed(max, label).min(1, { error: `${label} é obrigatório` })

const optionalText = (max: number, label: string) =>
  trimmed(max, label)
    .optional()
    .nullable()
    .transform((v) => (v ? v : null))

const uuid = z.uuid({ error: 'Identificador inválido' })
const optionalUuid = z
  .union([uuid, z.literal(''), z.null()])
  .optional()
  .transform((v) => (v ? v : null))

/** Aceita número ou texto no formato brasileiro ("1.299,90"). */
export const moneySchema = z
  .union([z.number(), z.string(), z.null()])
  .optional()
  .transform((v, ctx) => {
    if (v === null || v === undefined || v === '') return null
    const n = parseMoney(v)
    if (n === null || n < 0 || n > 10_000_000) {
      ctx.addIssue({ code: 'custom', message: 'Valor inválido' })
      return z.NEVER
    }
    return n
  })

export const httpsUrl = z
  .string()
  .trim()
  .max(2048, { error: 'URL longa demais' })
  .refine(
    (v) => {
      try {
        return new URL(v).protocol === 'https:'
      } catch {
        return false
      }
    },
    { error: 'Informe uma URL completa começando com https://' },
  )

const imageUrl = z
  .union([z.literal(''), z.null(), httpsUrl])
  .optional()
  .transform((v) => (v ? v : null))

// ---------------- Produtos ----------------
export const linkInputSchema = z.object({
  id: optionalUuid,
  store: z.enum(STORE_IDS).optional(),
  url: httpsUrl,
  currentPrice: moneySchema,
  previousPrice: moneySchema,
  outOfStock: z.boolean().optional().default(false),
})
export type LinkInput = z.infer<typeof linkInputSchema>

export const productInputSchema = z.object({
  listId: optionalUuid,
  name: requiredText(160, 'Nome'),
  description: optionalText(2000, 'Descrição'),
  imageUrl,
  categoryId: optionalUuid,
  subcategoryId: optionalUuid,
  referencePrice: moneySchema,
  status: z.enum(['available', 'unavailable']).default('available'),
  links: z.array(linkInputSchema).max(10, { error: 'No máximo 10 links por produto' }).default([]),
})
export type ProductInput = z.infer<typeof productInputSchema>

// ---------------- Listas privadas ----------------
const listSlug = z
  .string()
  .trim()
  .toLowerCase()
  .refine((v) => v === '' || /^[a-z0-9][a-z0-9-]{1,58}[a-z0-9]$/.test(v), {
    error: 'Use de 3 a 60 letras minúsculas, números ou hífens (sem acento e sem espaço)',
  })
  .optional()
  .transform((v) => (v ? v : null))

const listPassword = z
  .string({ error: 'Informe a senha' })
  .min(6, { error: 'A senha precisa ter pelo menos 6 caracteres' })
  .max(100, { error: 'Senha longa demais' })

export const listTextsSchema = z.object({
  name: requiredText(80, 'Nome interno'),
  title: requiredText(80, 'Título'),
  subtitle: trimmed(160, 'Subtítulo'),
  occasion: trimmed(80, 'Ocasião'),
  intro: trimmed(800, 'Texto de apresentação'),
  slug: listSlug,
})

export const listCreateSchema = listTextsSchema.extend({ password: listPassword })
export const listPasswordSchema = z.object({ password: listPassword })
export const listUnlockSchema = z.object({ password: z.string().min(1, { error: 'Digite a senha' }).max(200) })

// ---------------- Categorias ----------------
export const categoryInputSchema = z.object({ name: requiredText(80, 'Nome') })
export const subcategoryInputSchema = z.object({ categoryId: uuid, name: requiredText(80, 'Nome') })
export const deleteCategorySchema = z.object({ categoryId: uuid, reassignTo: optionalUuid })

// ---------------- Compradores ----------------
export const buyerInputSchema = z.object({
  name: requiredText(80, 'Nome'),
  notes: optionalText(500, 'Observações'),
})

// ---------------- Configurações ----------------
export const settingsInputSchema = z.object({
  title: requiredText(80, 'Título'),
  subtitle: trimmed(160, 'Subtítulo'),
  occasion: trimmed(80, 'Ocasião'),
  intro: trimmed(800, 'Texto de apresentação'),
  showPurchased: z.boolean(),
  showStoreNames: z.boolean(),
  defaultSort: z.enum(['position', 'created', 'price_asc', 'price_desc', 'name']),
})

export const addressInputSchema = z.object({
  recipientName: trimmed(120, 'Destinatário'),
  cep: z
    .string()
    .trim()
    .refine((v) => v === '' || /^\d{5}-?\d{3}$/.test(v), { error: 'CEP no formato 00000-000' })
    .transform((v) => (v && !v.includes('-') ? `${v.slice(0, 5)}-${v.slice(5)}` : v)),
  street: trimmed(160, 'Logradouro'),
  number: trimmed(20, 'Número'),
  complement: trimmed(120, 'Complemento'),
  neighborhood: trimmed(120, 'Bairro'),
  city: trimmed(120, 'Cidade'),
  state: z
    .string()
    .trim()
    .toUpperCase()
    .refine((v) => v === '' || /^[A-Z]{2}$/.test(v), { error: 'Use a sigla do estado (ex.: SP)' }),
  instructions: trimmed(500, 'Instruções'),
})

// ---------------- Público ----------------
export const buyerCodeSchema = z
  .string({ error: 'Informe seu código' })
  .trim()
  .min(1, { error: 'Informe seu código' })
  .max(20, { error: 'Código inválido' })

export const reserveRequestSchema = z.object({
  productId: uuid,
  code: buyerCodeSchema,
  confirmPurchased: z.literal(true, { error: 'Confirme que a compra já foi realizada' }),
})

export const addressRequestSchema = z.object({ code: buyerCodeSchema })

export const adminLoginSchema = z.object({
  code: z.string().trim().min(1, { error: 'Informe o código' }).max(200),
})

// ---------------- Importação CSV ----------------
export const importRowSchema = z.object({
  name: requiredText(160, 'nome'),
  list: optionalText(80, 'lista'),
  description: optionalText(2000, 'descricao'),
  image_url: imageUrl,
  category: optionalText(80, 'categoria'),
  subcategory: optionalText(80, 'subcategoria'),
  reference_price: moneySchema,
  status: z
    .union([z.literal(''), z.enum(['available', 'unavailable', 'disponivel', 'indisponivel'])])
    .optional()
    .transform((v) => (v === 'unavailable' || v === 'indisponivel' ? 'unavailable' : 'available')),
  links: z
    .string()
    .optional()
    .transform((v) =>
      (v ?? '')
        .split(/[|\s]+/)
        .map((s) => s.trim())
        .filter(Boolean),
    )
    .pipe(z.array(httpsUrl).max(10)),
})
export type ImportRow = z.infer<typeof importRowSchema>

export function fieldErrorsOf(error: z.ZodError): Record<string, string[]> {
  const out: Record<string, string[]> = {}
  for (const issue of error.issues) {
    const key = issue.path.join('.') || '_'
    ;(out[key] ??= []).push(issue.message)
  }
  return out
}

export function firstError(error: z.ZodError): string {
  return error.issues[0]?.message ?? 'Dados inválidos'
}
