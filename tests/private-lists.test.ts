import { describe, expect, it } from 'vitest'
import { applyMigration, createTestDatabase } from './helpers/pglite'
import {
  createListToken,
  generateListSlug,
  hashListPassword,
  listCookieName,
  SLUG_PATTERN,
  verifyListPassword,
  verifyListToken,
} from '@/lib/list-access'
import { buildImportPreview } from '@/lib/import-preview'
import { listCreateSchema, productInputSchema } from '@/schemas'

const SECRET = 'z'.repeat(48)
const PRIVATE_MIGRATION = '20261214000000_private_lists.sql'

describe('migration das listas privadas sobre um banco em uso', () => {
  it('não altera produtos, compradores nem compras existentes', async () => {
    const db = await createTestDatabase({ until: PRIVATE_MIGRATION })
    const p = (await db.query<{ id: string }>("insert into products (name, position) values ('Perfume', 1), ('Bolsa', 2) returning id")).rows
    const b = (await db.query<{ id: string }>(
      "insert into buyers (name, code_hash, code_ciphertext, code_hint) values ('Ana', $1, 'x', 'AB') returning id",
      ['a'.padEnd(64, '0')],
    )).rows[0]
    await db.query('select * from reserve_product($1, $2)', [p[0]?.id, b?.id])
    const before = (await db.query('select id, name, position, reserved_at from products order by position')).rows

    await applyMigration(db, PRIVATE_MIGRATION)

    const after = (await db.query<{ list_id: string | null }>('select id, name, position, reserved_at, list_id from products order by position')).rows
    expect(after.map(({ list_id: _l, ...rest }) => rest)).toEqual(before)
    expect(after.every((r) => r.list_id === null)).toBe(true)
    expect((await db.query<{ n: number }>('select count(*)::int n from reservations where released_at is null')).rows[0]?.n).toBe(1)
    expect((await db.query<{ n: number }>('select count(*)::int n from buyers')).rows[0]?.n).toBe(1)
  })

  it('pode rodar duas vezes sem erro', async () => {
    const db = await createTestDatabase()
    await expect(applyMigration(db, PRIVATE_MIGRATION)).resolves.toBeUndefined()
  })
})

describe('tabela lists', () => {
  async function setup() {
    const db = await createTestDatabase()
    const list = (await db.query<{ id: string }>(
      "insert into lists (slug, name, password_hash) values ('familia-2026', 'Família', 'scrypt$x') returning id",
    )).rows[0]
    return { db, listId: list?.id as string }
  }

  it('lista com produtos não pode ser apagada', async () => {
    const { db, listId } = await setup()
    await db.query("insert into products (name, list_id) values ('Vela', $1)", [listId])
    await expect(db.query('delete from lists where id = $1', [listId])).rejects.toThrow(/foreign key/i)
  })

  it('endereço precisa ser único e no formato permitido', async () => {
    const { db } = await setup()
    await expect(db.query("insert into lists (slug, name, password_hash) values ('familia-2026', 'X', 'scrypt$x')")).rejects.toThrow(/unique|duplicate/i)
    await expect(db.query("insert into lists (slug, name, password_hash) values ('Com Espaço', 'X', 'scrypt$x')")).rejects.toThrow(/check/i)
  })

  it('reserva atômica vale igual para produtos de lista privada', async () => {
    const { db, listId } = await setup()
    const pid = (await db.query<{ id: string }>("insert into products (name, list_id) values ('Vela', $1) returning id", [listId])).rows[0]?.id
    const bid = (await db.query<{ id: string }>(
      "insert into buyers (name, code_hash, code_ciphertext, code_hint) values ('Bia', $1, 'x', 'CD') returning id",
      ['b'.padEnd(64, '0')],
    )).rows[0]?.id
    await db.query('select * from reserve_product($1, $2)', [pid, bid])
    await expect(db.query('select * from reserve_product($1, $2)', [pid, bid])).rejects.toThrow(/ALREADY_RESERVED/)
  })

  it('anon e authenticated não acessam a tabela', async () => {
    const { db } = await setup()
    const r = await db.query<{ ok: boolean }>("select has_table_privilege('anon', 'public.lists', 'select') ok")
    expect(r.rows[0]?.ok).toBe(false)
    const rls = await db.query<{ rls_on: boolean }>("select relrowsecurity as rls_on from pg_class where relname = 'lists'")
    expect(rls.rows[0]?.rls_on).toBe(true)
  })
})

describe('senha e acesso da lista', () => {
  it('guarda só o hash e confere a senha certa', async () => {
    const hash = await hashListPassword('natal-da-familia')
    expect(hash.startsWith('scrypt$')).toBe(true)
    expect(hash).not.toContain('natal-da-familia')
    expect(await verifyListPassword('natal-da-familia', hash)).toBe(true)
    expect(await verifyListPassword('natal-da-familiA', hash)).toBe(false)
    expect(await verifyListPassword('x', 'formato-invalido')).toBe(false)
    expect(await hashListPassword('natal-da-familia')).not.toBe(hash)
  })

  it('o acesso vale só para a lista certa e cai ao trocar a senha ou desativar', async () => {
    const list = { id: '11111111-1111-4111-8111-111111111111', passwordVersion: 1, isActive: true }
    const token = await createListToken(list.id, 1, SECRET)
    expect(await verifyListToken(token, list, SECRET)).toBe(true)
    expect(await verifyListToken(token, { ...list, passwordVersion: 2 }, SECRET)).toBe(false)
    expect(await verifyListToken(token, { ...list, isActive: false }, SECRET)).toBe(false)
    expect(await verifyListToken(token, { ...list, id: '22222222-2222-4222-8222-222222222222' }, SECRET)).toBe(false)
    expect(await verifyListToken(token, list, 'w'.repeat(48))).toBe(false)
    expect(await verifyListToken(undefined, list, SECRET)).toBe(false)
  })

  it('gera endereços válidos e difíceis de adivinhar', () => {
    const seen = new Set<string>()
    for (let i = 0; i < 200; i++) {
      const s = generateListSlug()
      expect(SLUG_PATTERN.test(s)).toBe(true)
      seen.add(s)
    }
    expect(seen.size).toBe(200)
    expect(listCookieName('11111111-1111-4111-8111-111111111111')).toBe('wl_list_11111111111141118111111111111111')
  })
})

describe('validação', () => {
  it('criação de lista exige senha de 6+ caracteres e endereço válido', () => {
    const base = { name: 'Família', title: 'Natal', subtitle: '', occasion: '', intro: '' }
    expect(listCreateSchema.safeParse({ ...base, password: '12345' }).success).toBe(false)
    expect(listCreateSchema.safeParse({ ...base, password: '123456', slug: 'Tem Espaço' }).success).toBe(false)
    const ok = listCreateSchema.parse({ ...base, password: '123456', slug: 'Familia-2026' })
    expect(ok.slug).toBe('familia-2026')
    expect(listCreateSchema.parse({ ...base, password: '123456', slug: '' }).slug).toBeNull()
  })

  it('produto sem lista vai para a lista principal', () => {
    expect(productInputSchema.parse({ name: 'X' }).listId).toBeNull()
    expect(productInputSchema.parse({ name: 'X', listId: '' }).listId).toBeNull()
  })

  it('importação: coluna lista por nome ou endereço, duplicados contados por lista', () => {
    const lists = [{ id: 'L1', name: 'Família', slug: 'familia-2026' }]
    const existing = [{ id: 'p1', name: 'Vela', listId: null }]
    const csv = 'nome,lista\nVela,\nVela,Família\nCaneca,familia-2026\nTaça,Inexistente\n'
    const p = buildImportPreview(csv, existing, [], lists)
    expect(p.rows.map((r) => [r.listId, r.duplicateOf, r.ok])).toEqual([
      [null, 'p1', true],
      ['L1', null, true],
      ['L1', null, true],
      [null, null, false],
    ])
  })
})
