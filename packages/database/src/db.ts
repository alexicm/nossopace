import { mkdirSync, readdirSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

/** Interface mínima de banco, implementada por postgres.js (Supabase) e PGlite (dev/testes). */
export interface Db {
  query<T = Record<string, unknown>>(sql: string, params?: unknown[]): Promise<T[]>;
  exec(sql: string): Promise<void>;
  transaction<T>(fn: (tx: Db) => Promise<T>): Promise<T>;
  close(): Promise<void>;
  readonly kind: "postgres" | "pglite";
}

/** Pasta das migrations. Sob bundlers (Next), import.meta.url pode não ser file:; use MIGRATIONS_DIR. */
export function migrationsDir(): string {
  if (process.env.MIGRATIONS_DIR) return process.env.MIGRATIONS_DIR;
  try {
    const here = fileURLToPath(new URL(".", import.meta.url));
    return resolve(here, "../../../supabase/migrations");
  } catch {
    return resolve(process.cwd(), "../../supabase/migrations");
  }
}

/** Cria um PGlite com as extensões usadas pelas migrations. dataDir = undefined -> memória. */
export async function createPgliteDb(dataDir?: string): Promise<Db> {
  const { PGlite } = await import("@electric-sql/pglite");
  const { pg_trgm } = await import("@electric-sql/pglite/contrib/pg_trgm");
  const { unaccent } = await import("@electric-sql/pglite/contrib/unaccent");
  const extensions = { pg_trgm, unaccent };
  const pg = dataDir ? new PGlite(dataDir, { extensions }) : new PGlite({ extensions });
  await pg.waitReady;

  const wrap = (q: { query: typeof pg.query; exec: typeof pg.exec }): Omit<Db, "transaction" | "close" | "kind"> => ({
    async query<T>(sql: string, params: unknown[] = []) {
      const r = await q.query<T>(sql, params as never[]);
      return r.rows;
    },
    async exec(sql: string) {
      await q.exec(sql);
    },
  });
  const db: Db = {
    kind: "pglite",
    ...wrap(pg),
    async transaction(fn) {
      return pg.transaction(async (tx) => fn({ kind: "pglite", ...wrap(tx as never), transaction: (f) => f(db), close: async () => {} }));
    },
    async close() {
      await pg.close();
    },
  };
  return db;
}

/** Conexão com Postgres/Supabase (DATABASE_URL). Usa o driver postgres.js. */
export async function createPostgresDb(url: string): Promise<Db> {
  const { default: postgres } = await import("postgres");
  const sql = postgres(url, { max: 5, prepare: false, onnotice: () => {} });
  // postgres.js: Sql e TransactionSql compartilham unsafe(); tipamos pelo mínimo usado.
  type Runner = { unsafe: (q: string, p?: never[]) => Promise<unknown> };
  const make = (s: Runner, root = false): Db => ({
    kind: "postgres",
    async query<T>(text: string, params: unknown[] = []) {
      return (await s.unsafe(text, params as never[])) as unknown as T[];
    },
    async exec(text: string) {
      await s.unsafe(text);
    },
    async transaction(fn) {
      if (root) return (await sql.begin((tx) => fn(make(tx as unknown as Runner)))) as never;
      return fn(make(s));
    },
    async close() {
      if (root) await sql.end();
    },
  });
  return make(sql as unknown as Runner, true);
}

export async function createDbFromEnv(): Promise<Db> {
  const url = process.env.DATABASE_URL;
  if (url) return createPostgresDb(url);
  const dir = process.env.PGLITE_DATA_DIR ?? resolve(process.cwd(), "data/pglite");
  mkdirSync(dir, { recursive: true });
  const db = await createPgliteDb(dir);
  await migrate(db);
  return db;
}

/**
 * Shim do ambiente Supabase para PGlite: schema auth, auth.uid() e papéis anon/authenticated.
 * Em produção, o Supabase já fornece tudo isso.
 */
const SUPABASE_SHIM = `
do $$ begin
  if not exists (select 1 from pg_roles where rolname = 'anon') then create role anon nologin; end if;
  if not exists (select 1 from pg_roles where rolname = 'authenticated') then create role authenticated nologin; end if;
end $$;
create schema if not exists auth;
create or replace function auth.uid() returns uuid language sql stable as
$$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
grant usage on schema public, auth to anon, authenticated;
`;

/** Aplica as migrations de supabase/migrations em ordem, registrando-as em schema_migrations. */
export async function migrate(db: Db, dir = migrationsDir()): Promise<string[]> {
  if (db.kind === "pglite") await db.exec(SUPABASE_SHIM);
  await db.exec(`create table if not exists public.schema_migrations (version text primary key, applied_at timestamptz not null default now())`);
  const done = new Set((await db.query<{ version: string }>(`select version from public.schema_migrations`)).map((r) => r.version));
  const files = readdirSync(dir).filter((f) => f.endsWith(".sql")).sort();
  const applied: string[] = [];
  for (const f of files) {
    if (done.has(f)) continue;
    const sql = readFileSync(join(dir, f), "utf8");
    await db.transaction(async (tx) => {
      await tx.exec(sql);
      await tx.query(`insert into public.schema_migrations (version) values ($1)`, [f]);
    });
    applied.push(f);
  }
  if (db.kind === "pglite") {
    await db.exec(`grant select on all tables in schema public to anon, authenticated;`);
  }
  return applied;
}
