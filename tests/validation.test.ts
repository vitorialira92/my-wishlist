import { describe, expect, it } from 'vitest'
import { addressInputSchema, productInputSchema, reserveRequestSchema, settingsInputSchema } from '@/schemas'
import { parseMoney } from '@/lib/format'
import { toCsv } from '@/lib/csv'
import { buildImportPreview } from '@/lib/import-preview'

describe('validação de produto', () => {
  it('aceita preço brasileiro e converte', () => {
    const r = productInputSchema.parse({
      name: '  Perfume  ',
      referencePrice: '1.299,90',
      links: [{ url: 'https://www.amazon.com.br/dp/B000000001', currentPrice: 'R$ 89,90' }],
    })
    expect(r.name).toBe('Perfume')
    expect(r.referencePrice).toBe(1299.9)
    expect(r.links[0]?.currentPrice).toBe(89.9)
    expect(r.status).toBe('available')
  })

  it('recusa nome vazio, URL sem https e preço inválido', () => {
    const r = productInputSchema.safeParse({ name: ' ', imageUrl: 'http://x.com/a.jpg', referencePrice: 'abc', links: [{ url: 'javascript:alert(1)' }] })
    expect(r.success).toBe(false)
    const paths = r.error?.issues.map((i) => i.path.join('.'))
    expect(paths).toEqual(expect.arrayContaining(['name', 'imageUrl', 'referencePrice', 'links.0.url']))
  })

  it('limita a quantidade de links', () => {
    const links = Array.from({ length: 11 }, (_, i) => ({ url: `https://loja.com/${i}` }))
    expect(productInputSchema.safeParse({ name: 'X', links }).success).toBe(false)
  })
})

describe('validação de reserva', () => {
  it('exige confirmação explícita de compra', () => {
    const base = { productId: '6f1c1d2e-8b7a-4c3d-9e2f-1a2b3c4d5e6f', code: 'A7K9M2' }
    expect(reserveRequestSchema.safeParse(base).success).toBe(false)
    expect(reserveRequestSchema.safeParse({ ...base, confirmPurchased: false }).success).toBe(false)
    expect(reserveRequestSchema.safeParse({ ...base, confirmPurchased: true }).success).toBe(true)
    expect(reserveRequestSchema.safeParse({ ...base, productId: '1', confirmPurchased: true }).success).toBe(false)
  })
})

describe('endereço e configurações', () => {
  it('formata CEP e UF', () => {
    const a = addressInputSchema.parse({
      recipientName: 'Ana', cep: '01310100', street: 'Av', number: '1', complement: '', neighborhood: '', city: 'SP', state: 'sp', instructions: '',
    })
    expect(a.cep).toBe('01310-100')
    expect(a.state).toBe('SP')
    expect(addressInputSchema.safeParse({ ...a, cep: '123' }).success).toBe(false)
  })

  it('recusa ordenação desconhecida', () => {
    const s = { title: 'T', subtitle: '', occasion: '', intro: '', showPurchased: true, showStoreNames: true, defaultSort: 'random' }
    expect(settingsInputSchema.safeParse(s).success).toBe(false)
  })
})

describe('dinheiro e CSV', () => {
  it('interpreta formatos de preço', () => {
    expect(parseMoney('R$ 1.234,56')).toBe(1234.56)
    expect(parseMoney('99.9')).toBe(99.9)
    expect(parseMoney('')).toBeNull()
  })

  it('protege contra injeção de fórmula e escapa vírgulas', () => {
    const csv = toCsv([{ a: '=HYPERLINK("x")', b: 'um, dois' }], [
      { header: 'a', value: (r) => r.a },
      { header: 'b', value: (r) => r.b },
    ])
    expect(csv).toContain(`"'=HYPERLINK(""x"")"`)
    expect(csv).toContain('"um, dois"')
  })

  it('prévia de importação aponta erros, duplicados e categorias novas', () => {
    const csv = 'nome,categoria,preco_referencia,links\nNovo,Jardim,10,https://a.com/x\nExistente,,,\nRuim,,abc,\nNovo,,,\n'
    const p = buildImportPreview(csv, [{ id: 'p1', name: 'existente' }], [])
    expect(p.summary.total).toBe(4)
    expect(p.summary.duplicates).toBe(1)
    expect(p.summary.invalid).toBe(2) // preço inválido + nome repetido no arquivo
    expect(p.summary.newCategories).toEqual(['Jardim'])
    expect(p.rows[0]?.data?.links).toEqual(['https://a.com/x'])
  })

  it('arquivo sem coluna nome é recusado', () => {
    expect(buildImportPreview('titulo\nX\n', [], []).fileErrors.length).toBeGreaterThan(0)
  })
})
