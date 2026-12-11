const brl = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })

export function formatBRL(value: number | null | undefined): string {
  if (value === null || value === undefined || Number.isNaN(value)) return '—'
  return brl.format(value)
}

const dateTime = new Intl.DateTimeFormat('pt-BR', {
  dateStyle: 'short',
  timeStyle: 'short',
  timeZone: 'America/Sao_Paulo',
})

const dateOnly = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'medium', timeZone: 'America/Sao_Paulo' })

export function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return '—'
  const d = new Date(iso)
  return Number.isNaN(d.getTime()) ? '—' : dateTime.format(d)
}

export function formatDate(iso: string | null | undefined): string {
  if (!iso) return '—'
  const d = new Date(iso)
  return Number.isNaN(d.getTime()) ? '—' : dateOnly.format(d)
}

/** Converte "1.234,56", "1234.56", "R$ 99,90" em número. */
export function parseMoney(input: string | number | null | undefined): number | null {
  if (input === null || input === undefined) return null
  if (typeof input === 'number') return Number.isFinite(input) ? input : null
  let s = input.replace(/[^\d.,-]/g, '').trim()
  if (!s) return null
  if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.')
  const n = Number(s)
  return Number.isFinite(n) ? Math.round(n * 100) / 100 : null
}

export function formatAddress(a: {
  recipientName: string
  street: string
  number: string
  complement: string
  neighborhood: string
  city: string
  state: string
  cep: string
}): string {
  const line1 = [a.street, a.number].filter(Boolean).join(', ')
  const line2 = [a.complement, a.neighborhood].filter(Boolean).join(', ')
  const line3 = [a.city, a.state].filter(Boolean).join('/')
  return [a.recipientName, line1, line2, line3, a.cep ? `CEP ${a.cep}` : ''].filter(Boolean).join('\n')
}

export function isAddressFilled(a: { street: string; city: string; cep: string }): boolean {
  return Boolean(a.street && a.city && a.cep)
}
