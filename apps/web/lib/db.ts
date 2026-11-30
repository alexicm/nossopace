import "server-only";
import { resolve } from "node:path";
import { createPgliteDb, createPostgresDb, migrate, type Db } from "@trb/database";

/**
 * Conexão do app web. Produção: DATABASE_URL (Supabase). Local: PGlite em data/pglite.
 * PGlite aceita um processo por vez: pare o `pnpm dev:web` antes de rodar o worker.
 */
const g = globalThis as unknown as { __trbDb?: Promise<Db> };
export function db(): Promise<Db> {
  g.__trbDb ??= (async () => {
    if (process.env.DATABASE_URL) return createPostgresDb(process.env.DATABASE_URL);
    const d = await createPgliteDb(process.env.PGLITE_DATA_DIR ?? resolve(process.cwd(), "../../data/pglite"));
    await migrate(d, process.env.MIGRATIONS_DIR ?? resolve(process.cwd(), "../../supabase/migrations"));
    return d;
  })();
  return g.__trbDb;
}

/** Prévia local: mostra edições ainda não publicadas, sempre com aviso. Nunca ativo em produção. */
export const PREVIEW_UNPUBLISHED = process.env.NODE_ENV !== "production" && process.env.PREVIEW_UNPUBLISHED !== "0";
export const publishedFilter = (alias = "ed") => (PREVIEW_UNPUBLISHED ? "true" : `${alias}.published`);
