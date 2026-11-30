/**
 * Testes de integração do pipeline sobre Postgres real (PGlite em memória).
 * TODOS os dados aqui são FICTÍCIOS (fixtures de teste), identificados pelo prefixo "FIXTURE".
 */
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createPgliteDb, migrate, PgPipelineStore, type Db } from "@trb/database";
import {
  AdapterRegistry,
  createExtractionJob,
  PoliteFetcher,
  runExtractionJob,
  type ExtractionPage,
  type ExtractionPartition,
  type RaceSourceAdapter,
  type SourceInput,
} from "@trb/extraction-engine";
import { RunKingBlockedAdapter } from "@trb/adapters";

type Row = { nome: string; peito: string; cat: string; tempo: string; pos: number; dist: string };

function fixtureRows(dist: string, n: number, offset = 0): Row[] {
  return Array.from({ length: n }, (_, i) => ({
    nome: `FIXTURE Atleta ${dist} ${i + offset + 1}`,
    peito: String(1000 + i + offset),
    cat: i % 2 ? "M3034" : "F3034",
    tempo: `00:${String(20 + Math.floor((i + offset) / 2)).padStart(2, "0")}:${String((i * 7) % 60).padStart(2, "0")}`,
    pos: i + offset + 1,
    dist,
  }));
}

/** Adapter de teste paginado (3 páginas de 10 por distância). Comportamentos configuráveis. */
class FakeAdapter implements RaceSourceAdapter {
  id = "fake";
  version = "1.0.0";
  sourceId = "fake_source";
  strategy = "http_json" as const;
  expectedSchemaFingerprint = "v1";
  calls: string[] = [];
  failOnce: string | null = null;
  repeatPage = false;
  schema = "v1";
  rows: Record<string, Row[]> = { "10K": fixtureRows("10K", 30), "5K": fixtureRows("5K", 30) };
  detect(i: SourceInput) {
    return i.url?.startsWith("https://fixture.test/") ?? false;
  }
  async discover() {
    return {
      event: { eventKey: "fixture-corrida", eventName: "FIXTURE Corrida de Teste", editionKey: "2025", year: 2025, eventDate: "2025-05-01" },
      partitions: Object.keys(this.rows).map((d) => ({ key: `d:${d}`, distanceKey: d, distanceLabel: d, expectedTotal: this.rows[d]!.length })),
    };
  }
  async extractPage(_: unknown, p: ExtractionPartition, cursor: string | null): Promise<ExtractionPage> {
    const page = this.repeatPage ? 0 : Number(cursor ?? 0);
    const key = `${p.key}:${page}`;
    this.calls.push(key);
    if (this.failOnce === key) {
      this.failOnce = null;
      throw new Error("FIXTURE falha de rede simulada");
    }
    const recs = this.rows[p.distanceKey]!.slice(page * 10, page * 10 + 10);
    const bytes = new TextEncoder().encode(JSON.stringify(recs));
    return { records: recs, rawDocument: { url: `https://fixture.test/${p.distanceKey}?p=${page}`, contentType: "application/json", bytes, inlineText: JSON.stringify(recs) }, nextCursor: page < 2 ? String(page + 1) : null, schemaFingerprint: this.schema };
  }
  mapRecord(r: Record<string, unknown>, p: ExtractionPartition) {
    return { athleteName: String(r.nome), bibNumber: String(r.peito), category: String(r.cat), grossTime: String(r.tempo), overallRank: Number(r.pos), distanceLabel: p.distanceLabel };
  }
}

let db: Db;
let store: PgPipelineStore;
let adapter: FakeAdapter;
let registry: AdapterRegistry;
const input: SourceInput = { url: "https://fixture.test/evento" };
const noNet = new PoliteFetcher({ fetchImpl: (() => Promise.reject(new Error("rede desativada nos testes"))) as typeof fetch });

beforeEach(async () => {
  db = await createPgliteDb();
  await migrate(db);
  await db.query(`insert into data_sources (id, name, kind, collection_policy, min_request_interval_ms) values ('fake_source','FIXTURE fonte','other','ALLOWED',250)`);
  store = new PgPipelineStore(db);
  adapter = new FakeAdapter();
  registry = new AdapterRegistry().register(adapter).register(new RunKingBlockedAdapter());
});
afterEach(async () => db.close());

const count = async (sql: string) => (await db.query<{ n: number }>(sql))[0]!.n;

describe("pipeline de extração", () => {
  it("extrai, normaliza, valida e importa com rastreabilidade", async () => {
    const { job } = await createExtractionJob({ store, registry }, input);
    const out = await runExtractionJob(job.id, input, { store, registry, fetcher: noNet });
    expect(out.status).toBe("COMPLETED");
    expect(await count(`select count(*)::int n from race_results`)).toBe(60);
    expect(await count(`select count(*)::int n from race_results where source_record_hash is null or raw_result_id is null`)).toBe(0);
    expect(await count(`select count(*)::int n from result_versions`)).toBe(60);
  });

  it("retoma job interrompido do checkpoint sem recomeçar", async () => {
    adapter.failOnce = "d:10K:2";
    const { job } = await createExtractionJob({ store, registry }, input);
    const first = await runExtractionJob(job.id, input, { store, registry, fetcher: noNet });
    expect(first.status).toBe("FAILED");
    const cp = await store.getCheckpoint(job.id, "d:10K");
    expect(cp).toMatchObject({ pagesDone: 2, cursor: "2", completed: false });

    adapter.calls = [];
    await store.setJobStatus(job.id, "PENDING");
    const second = await runExtractionJob(job.id, input, { store, registry, fetcher: noNet });
    expect(second.status).toBe("COMPLETED");
    expect(adapter.calls[0]).toBe("d:10K:2"); // continuou da página 3, não da 1
    expect(await count(`select count(*)::int n from race_results`)).toBe(60);
  });

  it("reexecutar a extração não duplica resultados", async () => {
    for (let i = 0; i < 2; i++) {
      const { job } = await createExtractionJob({ store, registry }, input);
      await runExtractionJob(job.id, input, { store, registry, fetcher: noNet });
    }
    expect(await count(`select count(*)::int n from race_results`)).toBe(60);
    const jobs = await db.query<{ stats: { import: { unchanged: number; inserted: number } } }>(`select stats from extraction_jobs order by created_at`);
    expect(jobs[1]!.stats.import).toMatchObject({ inserted: 0, unchanged: 60 });
  });

  it("resultado corrigido na fonte gera nova versão e conflito (sem sobrescrever em silêncio)", async () => {
    const { job } = await createExtractionJob({ store, registry }, input);
    await runExtractionJob(job.id, input, { store, registry, fetcher: noNet });
    adapter.rows["10K"]![0]!.tempo = "00:19:59";
    const { job: j2 } = await createExtractionJob({ store, registry }, input);
    const out = await runExtractionJob(j2.id, input, { store, registry, fetcher: noNet });
    expect((out.stats.import as { updated: number }).updated).toBe(1);
    expect(await count(`select count(*)::int n from result_versions where change_reason='SOURCE_CHANGED'`)).toBe(1);
    expect(await count(`select count(*)::int n from result_conflicts where conflict_type='SOURCE_CHANGED'`)).toBe(1);
  });

  it("página repetida (paginação quebrada) retém a importação", async () => {
    adapter.repeatPage = true;
    const { job } = await createExtractionJob({ store, registry }, input);
    const out = await runExtractionJob(job.id, input, { store, registry, fetcher: noNet });
    expect(out.status).toBe("FAILED");
    expect(out.issues.some((i) => i.ruleCode === "REPEATED_PAGE")).toBe(true);
    expect(await count(`select count(*)::int n from race_results`)).toBe(0);
    expect(await count(`select count(*)::int n from raw_results`)).toBeGreaterThan(0); // Bronze preservado
  });

  it("mudança de schema bloqueia a importação (self-healing)", async () => {
    adapter.schema = "v2";
    const { job } = await createExtractionJob({ store, registry }, input);
    const out = await runExtractionJob(job.id, input, { store, registry, fetcher: noNet });
    expect(out.status).toBe("FAILED");
    expect(out.issues.some((i) => i.ruleCode === "SCHEMA_CHANGED" && i.severity === "BLOCKER")).toBe(true);
  });

  it("paginação incompleta gera divergência de volume", async () => {
    adapter.rows["5K"] = fixtureRows("5K", 30);
    const orig = adapter.discover.bind(adapter);
    adapter.discover = async () => {
      const d = await orig();
      d.partitions[1]!.expectedTotal = 40; // fonte anuncia 40, só existem 30
      return d;
    };
    const { job } = await createExtractionJob({ store, registry }, input);
    const out = await runExtractionJob(job.id, input, { store, registry, fetcher: noNet });
    expect(out.issues.some((i) => i.ruleCode === "VOLUME_DIVERGENCE")).toBe(true);
    expect(out.status).toBe("FAILED");
  });

  it("pausa e cancelamento são respeitados entre páginas", async () => {
    const { job } = await createExtractionJob({ store, registry }, input);
    const out = await runExtractionJob(job.id, input, {
      store, registry, fetcher: noNet,
      hooks: { afterPage: async (_, pages) => { if (pages === 1) await store.setJobStatus(job.id, "PAUSED"); } },
    });
    expect(out.status).toBe("PAUSED");
    expect(await count(`select count(*)::int n from race_results`)).toBe(0);
  });

  it("fonte bloqueada por termos (RunKing) não recebe nenhuma requisição", async () => {
    let requests = 0;
    const spy = new PoliteFetcher({ fetchImpl: (() => { requests++; return Promise.reject(new Error("x")); }) as typeof fetch });
    const blocked: SourceInput = { url: "https://resultados.runking.com.br/maratona-do-rio/maratona-do-rio-2025" };
    const { job, adapter: a } = await createExtractionJob({ store, registry }, blocked);
    expect(a.id).toBe("runking");
    const out = await runExtractionJob(job.id, blocked, { store, registry, fetcher: spy });
    expect(out.status).toBe("BLOCKED");
    expect(requests).toBe(0);
  });

  it("modo amostra respeita o limite", async () => {
    const { job } = await createExtractionJob({ store, registry }, input, { mode: "sample", sampleLimit: 15 });
    const out = await runExtractionJob(job.id, input, { store, registry, fetcher: noNet });
    expect(out.stats.unique).toBe(15);
  });
});
