import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createPgliteDb, migrate, type Db } from "./db";

let db: Db;
beforeAll(async () => {
  db = await createPgliteDb();
  await migrate(db);
});
afterAll(async () => db.close());

describe("migrations", () => {
  it("aplica todas e é idempotente", async () => {
    expect(await migrate(db)).toEqual([]);
    const t = await db.query<{ n: number }>(`select count(*)::int as n from information_schema.tables where table_schema='public'`);
    expect(t[0]!.n).toBeGreaterThan(30);
  });

  it("name_key remove acento e pontuação (unaccent + pg_trgm disponíveis)", async () => {
    const r = await db.query<{ k: string; s: number }>(`select public.name_key('JOÃO  da Silva.') as k, similarity('joao silva','joao da silva') as s`);
    expect(r[0]!.k).toBe("joao da silva");
    expect(r[0]!.s).toBeGreaterThan(0.5);
  });

  it("fontes seed: RunKing bloqueada", async () => {
    const r = await db.query<{ collection_policy: string }>(`select collection_policy from data_sources where id='runking'`);
    expect(r[0]!.collection_policy).toBe("BLOCKED");
  });

  it("CHECK constraints rejeitam status inválido", async () => {
    await expect(db.query(`insert into data_sources (id,name,kind,collection_policy) values ('x','x','other','TALVEZ')`)).rejects.toThrow();
  });
});

describe("RLS", () => {
  it("anon só enxerga edições publicadas e nunca vê dados brutos", async () => {
    await db.exec(`
      insert into race_events (id, slug, name) values ('00000000-0000-0000-0000-000000000001','teste-rls','Prova Teste RLS (fixture)');
      insert into race_editions (event_id, year, published) values ('00000000-0000-0000-0000-000000000001', 2025, true), ('00000000-0000-0000-0000-000000000001', 2024, false);
    `);
    const seen = await db.transaction(async (tx) => {
      await tx.exec(`set local role anon`);
      const eds = await tx.query<{ year: number }>(`select year from race_editions order by year`);
      const raw = await tx.query(`select * from raw_results`);
      const jobs = await tx.query(`select * from extraction_jobs`);
      return { eds, raw, jobs };
    });
    expect(seen.eds.map((e) => e.year)).toEqual([2025]);
    expect(seen.raw).toEqual([]);
    expect(seen.jobs).toEqual([]);
  });

  it("anon não consegue escrever", async () => {
    await expect(
      db.transaction(async (tx) => {
        await tx.exec(`set local role anon`);
        await tx.query(`update race_editions set published = true`);
        const r = await tx.query<{ n: number }>(`select count(*)::int n from race_editions where published`);
        if (r[0]!.n > 1) throw new Error("anon publicou");
        throw new Error("sem permissão efetiva");
      }),
    ).rejects.toThrow();
  });
});
