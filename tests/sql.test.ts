import { beforeEach, describe, expect, it } from 'vitest'
import type { PGlite } from '@electric-sql/pglite'
import { createTestDatabase } from './helpers/pglite'

/**
 * Testa as migrations reais e as funções transacionais no Postgres (PGlite).
 * A proteção contra duplicidade é do banco: trava de linha + índice parcial único.
 */
let db: PGlite
let productId: string
let buyerA: string
let buyerB: string

async function one<T>(sql: string, params: unknown[] = []): Promise<T> {
  const r = await db.query<T>(sql, params)
  return r.rows[0] as T
}

beforeEach(async () => {
  db = await createTestDatabase()
  productId = (await one<{ id: string }>("insert into products (name) values ('Perfume') returning id")).id
  const mk = async (name: string, hash: string) =>
    (await one<{ id: string }>(
      "insert into buyers (name, code_hash, code_ciphertext, code_hint) values ($1, $2, 'x', 'AB') returning id",
      [name, hash.padEnd(64, '0')],
    )).id
  buyerA = await mk('Ana', 'a')
  buyerB = await mk('Bia', 'b')
})

describe('reserve_product', () => {
  it('reserva um produto disponível e marca reserved_at', async () => {
    const r = await one<{ reservation_id: string }>('select * from reserve_product($1, $2)', [productId, buyerA])
    expect(r.reservation_id).toBeTruthy()
    const p = await one<{ reserved_at: string | null }>('select reserved_at from products where id = $1', [productId])
    expect(p.reserved_at).not.toBeNull()
  })

  it('impede a segunda reserva do mesmo produto', async () => {
    await db.query('select * from reserve_product($1, $2)', [productId, buyerA])
    await expect(db.query('select * from reserve_product($1, $2)', [productId, buyerB])).rejects.toThrow(/ALREADY_RESERVED/)
    const n = await one<{ n: number }>('select count(*)::int n from reservations where product_id = $1', [productId])
    expect(n.n).toBe(1)
  })

  it('o índice único barra duplicidade mesmo se alguém pular a função', async () => {
    await db.query('select * from reserve_product($1, $2)', [productId, buyerA])
    await expect(db.query('insert into reservations (product_id, buyer_id) values ($1, $2)', [productId, buyerB])).rejects.toThrow(
      /duplicate key|unique/i,
    )
  })

  it('recusa comprador inativo e produto indisponível', async () => {
    await db.query('update buyers set is_active = false where id = $1', [buyerA])
    await expect(db.query('select * from reserve_product($1, $2)', [productId, buyerA])).rejects.toThrow(/BUYER_INACTIVE/)
    await db.query("update products set status = 'unavailable' where id = $1", [productId])
    await expect(db.query('select * from reserve_product($1, $2)', [productId, buyerB])).rejects.toThrow(/PRODUCT_UNAVAILABLE/)
  })

  it('registra auditoria da reserva', async () => {
    await db.query('select * from reserve_product($1, $2)', [productId, buyerA])
    const a = await one<{ n: number }>("select count(*)::int n from audit_logs where action = 'reservation.created'")
    expect(a.n).toBe(1)
  })
})

describe('release_reservation (cancelamento administrativo)', () => {
  it('libera o produto, mantém o histórico e permite nova reserva', async () => {
    const r = await one<{ reservation_id: string }>('select * from reserve_product($1, $2)', [productId, buyerA])
    await db.query('select release_reservation($1, $2)', [r.reservation_id, 'engano'])
    const p = await one<{ reserved_at: string | null }>('select reserved_at from products where id = $1', [productId])
    expect(p.reserved_at).toBeNull()
    const old = await one<{ released_reason: string }>('select released_reason from reservations where id = $1', [r.reservation_id])
    expect(old.released_reason).toBe('engano')
    await db.query('select * from reserve_product($1, $2)', [productId, buyerB])
    const n = await one<{ n: number }>('select count(*)::int n from reservations where product_id = $1', [productId])
    expect(n.n).toBe(2)
    const log = await one<{ n: number }>("select count(*)::int n from audit_logs where action = 'reservation.released'")
    expect(log.n).toBe(1)
  })

  it('não libera duas vezes', async () => {
    const r = await one<{ reservation_id: string }>('select * from reserve_product($1, $2)', [productId, buyerA])
    await db.query('select release_reservation($1, null)', [r.reservation_id])
    await expect(db.query('select release_reservation($1, null)', [r.reservation_id])).rejects.toThrow(/RESERVATION_NOT_FOUND/)
  })
})

describe('integridade e permissões', () => {
  it('comprador com compras não pode ser apagado', async () => {
    await db.query('select * from reserve_product($1, $2)', [productId, buyerA])
    await expect(db.query('delete from buyers where id = $1', [buyerA])).rejects.toThrow(/foreign key/i)
  })

  it('códigos de comprador são únicos', async () => {
    await expect(
      db.query("insert into buyers (name, code_hash, code_ciphertext, code_hint) values ('X', $1, 'x', 'AB')", ['a'.padEnd(64, '0')]),
    ).rejects.toThrow(/duplicate key|unique/i)
  })

  it('subcategoria precisa pertencer à categoria do produto', async () => {
    const sub = await one<{ id: string }>("select s.id from subcategories s join categories c on c.id = s.category_id where c.name = 'Moda' limit 1")
    const cat = await one<{ id: string }>("select id from categories where name = 'Beleza'")
    await expect(
      db.query('update products set category_id = $1, subcategory_id = $2 where id = $3', [cat.id, sub.id, productId]),
    ).rejects.toThrow(/SUBCATEGORY_MISMATCH/)
  })

  it('delete_category reatribui produtos', async () => {
    const [beleza, moda] = (await db.query<{ id: string }>("select id from categories where name in ('Beleza','Moda') order by name")).rows
    await db.query('update products set category_id = $1 where id = $2', [beleza?.id, productId])
    const moved = await one<{ delete_category: number }>('select delete_category($1, $2)', [beleza?.id, moda?.id])
    expect(moved.delete_category).toBe(1)
    const p = await one<{ category_id: string }>('select category_id from products where id = $1', [productId])
    expect(p.category_id).toBe(moda?.id)
  })

  it('RLS ativo em todas as tabelas e sem acesso para anon', async () => {
    const r = await db.query<{ relname: string; relrowsecurity: boolean }>(
      "select relname, relrowsecurity from pg_class where relnamespace = 'public'::regnamespace and relkind = 'r'",
    )
    expect(r.rows.length).toBe(11)
    expect(r.rows.every((t) => t.relrowsecurity)).toBe(true)
    const grants = await one<{ n: number }>(
      "select count(*)::int n from information_schema.role_table_grants where grantee in ('anon','authenticated') and table_schema = 'public'",
    )
    expect(grants.n).toBe(0)
    const exec = await one<{ ok: boolean }>("select has_function_privilege('anon', 'public.reserve_product(uuid, uuid)', 'execute') ok")
    expect(exec.ok).toBe(false)
  })
})

describe('preços manuais', () => {
  it('não há estrutura de consulta automática e o preço guarda a data de atualização', async () => {
    const cols = (await db.query<{ column_name: string }>(
      "select column_name from information_schema.columns where table_name = 'product_links'",
    )).rows.map((r) => r.column_name)
    expect(cols).toContain('price_updated_at')
    expect(cols).not.toContain('check_status')
    expect(cols).not.toContain('price_source')
    const t = await one<{ n: number }>("select count(*)::int n from pg_tables where tablename = 'integration_tokens'")
    expect(t.n).toBe(0)
  })
})

describe('rate limiting persistente', () => {
  it('bloqueia ao atingir o limite e informa o tempo restante', async () => {
    for (let i = 0; i < 2; i++) {
      const r = await one<{ rate_limit_fail: number }>("select rate_limit_fail('k', 3, 900, 1800)")
      expect(r.rate_limit_fail).toBe(0)
    }
    const third = await one<{ rate_limit_fail: number }>("select rate_limit_fail('k', 3, 900, 1800)")
    expect(third.rate_limit_fail).toBeGreaterThan(1700)
    const status = await one<{ rate_limit_status: number }>("select rate_limit_status('k')")
    expect(status.rate_limit_status).toBeGreaterThan(1700)
    const other = await one<{ rate_limit_status: number }>("select rate_limit_status('outra')")
    expect(other.rate_limit_status).toBe(0)
  })
})
