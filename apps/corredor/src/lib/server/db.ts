import "server-only";
import { resolve } from "node:path";
import { createPgliteDb, createPostgresDb, migrate, type Db } from "@trb/database";
import { seedSimulation } from "./simulation";

/**
 * Banco: DATABASE_URL (Supabase) em produção; local, PGlite próprio deste app
 * (data/pglite-corredor) — PGlite aceita um processo por vez, então não compartilha
 * o diretório com o app da Running Data Platform. Em produção é o MESMO Postgres.
 */
const g = globalThis as unknown as { __corredorDb?: Promise<Db> };
export function db(): Promise<Db> {
  g.__corredorDb ??= (async () => {
    if (process.env.DATABASE_URL) return createPostgresDb(process.env.DATABASE_URL);
    const root = resolve(process.cwd(), "../..");
    const d = await createPgliteDb(process.env.PGLITE_DATA_DIR ?? (process.env.VERCEL ? "/tmp/pglite-corredor" : resolve(root, "data/pglite-corredor")));
    await migrate(d, resolve(root, "supabase/migrations"));
    await seedSimulation(d); // só com SIMULATED_DATA=1 (link público de demonstração)
    return d;
  })();
  return g.__corredorDb;
}

export const IS_DEMO_BACKEND = !process.env.DATABASE_URL;
