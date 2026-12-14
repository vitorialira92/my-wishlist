import { PGlite } from '@electric-sql/pglite'
import { readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'

const MIGRATIONS_DIR = path.resolve(__dirname, '../../supabase/migrations')

export function migrationFiles(): string[] {
  return readdirSync(MIGRATIONS_DIR)
    .filter((f) => f.endsWith('.sql'))
    .sort()
}

export async function applyMigration(db: PGlite, file: string): Promise<void> {
  await db.exec(readFileSync(path.join(MIGRATIONS_DIR, file), 'utf8'))
}

/**
 * Sobe um Postgres em memória (PGlite) com as migrations reais do projeto.
 * `until` para antes da migration indicada (para simular um banco já em uso).
 */
export async function createTestDatabase(opts: { until?: string } = {}): Promise<PGlite> {
  const db = new PGlite()
  await db.exec(`
    do $$ begin
      if not exists (select 1 from pg_roles where rolname = 'anon') then create role anon nologin; end if;
      if not exists (select 1 from pg_roles where rolname = 'authenticated') then create role authenticated nologin; end if;
      if not exists (select 1 from pg_roles where rolname = 'service_role') then create role service_role nologin bypassrls; end if;
    end $$;
  `)
  for (const file of migrationFiles()) {
    if (opts.until && file >= opts.until) break
    await applyMigration(db, file)
  }
  return db
}
