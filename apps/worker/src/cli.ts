import { readFileSync, mkdirSync, writeFileSync } from "node:fs";
import { basename, resolve } from "node:path";
import { createDefaultRegistry } from "@trb/adapters";
import { createDbFromEnv, PgPipelineStore } from "@trb/database";
import { createExtractionJob, runExtractionJob, type SourceInput } from "@trb/extraction-engine";
import { createLogger } from "@trb/shared";
import { buildRankings } from "./rankings";
import { exportResults } from "./export";

/**
 * Worker / CLI do Running Data Platform.
 *   extract --url <url> [--sample 100]
 *   extract --file <arquivo> --config <config.json>
 *   resume <jobId> [--url <url>]
 *   pause <jobId> | cancel <jobId>
 *   rank                 (gera snapshots de ranking reproduzíveis)
 *   export <jobId|all> [--format csv|json]
 *   jobs                 (lista jobs)
 */
const [cmd, ...rest] = process.argv.slice(2);
const arg = (name: string) => {
  const i = rest.indexOf(`--${name}`);
  return i >= 0 ? rest[i + 1] : undefined;
};
const root = resolve(import.meta.dirname, "../../..");
process.env.PGLITE_DATA_DIR ??= resolve(root, "data/pglite");

const logger = createLogger({ app: "worker" });
const db = await createDbFromEnv();
const store = new PgPipelineStore(db, { rawDir: resolve(root, "data/raw") });
const registry = createDefaultRegistry();

function inputFromArgs(): SourceInput {
  const url = arg("url");
  const file = arg("file");
  if (file) {
    const cfgPath = arg("config");
    if (!cfgPath) throw new Error("--config é obrigatório com --file");
    return { file: { name: basename(file), bytes: new Uint8Array(readFileSync(file)) }, config: JSON.parse(readFileSync(cfgPath, "utf8")) };
  }
  if (url) return { url };
  throw new Error("informe --url ou --file");
}

try {
  switch (cmd) {
    case "extract": {
      const input = inputFromArgs();
      const sample = arg("sample");
      const { job, adapter } = await createExtractionJob({ store, registry }, input, { mode: sample ? "sample" : "full", sampleLimit: sample ? Number(sample) : null });
      console.log(`job ${job.id} · adapter ${adapter.id}@${adapter.version} · fonte ${adapter.sourceId}`);
      const out = await runExtractionJob(job.id, input, { store, registry, logger });
      console.log(JSON.stringify({ status: out.status, stats: { ...out.stats, quality: undefined }, quality: out.quality?.score }, null, 2));
      break;
    }
    case "resume": {
      const job = await store.getJob(rest[0]!);
      if (!job) throw new Error("job não encontrado");
      if (job.status === "PAUSED" || job.status === "FAILED") await store.setJobStatus(job.id, "PENDING");
      const input: SourceInput = arg("url") || arg("file") ? inputFromArgs() : { url: job.inputUrl ?? undefined };
      const out = await runExtractionJob(job.id, input, { store, registry, logger });
      console.log(out.status, JSON.stringify(out.stats));
      break;
    }
    case "pause":
    case "cancel":
      await store.setJobStatus(rest[0]!, cmd === "pause" ? "PAUSED" : "CANCELLED");
      console.log("ok");
      break;
    case "jobs":
      console.table(await db.query(`select id, source_id, adapter_id, status, mode, created_at, error from extraction_jobs order by created_at desc limit 30`));
      break;
    case "rank":
      console.log(JSON.stringify(await buildRankings(db, { publish: rest.includes("--publish") }), null, 2));
      break;
    case "export": {
      const dir = resolve(root, "data/exports");
      mkdirSync(dir, { recursive: true });
      const files = await exportResults(db, rest[0] ?? "all", dir);
      console.log(files.join("\n"));
      break;
    }
    case "publish": {
      // Publicação é decisão humana (revisão). Registra auditoria.
      await db.query(`update race_editions set published = true where id = $1`, [rest[0]]);
      await db.query(`insert into verification_reviews (entity_type, entity_id, decision, reviewer, comment) values ('race_edition',$1,'PUBLISH',$2,$3)`, [rest[0], arg("by") ?? "cli", arg("comment") ?? null]);
      console.log("publicado");
      break;
    }
    default:
      console.log("comandos: extract | resume | pause | cancel | jobs | rank | export | publish");
  }
} finally {
  await db.close();
}
