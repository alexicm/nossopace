import { sha256, silentLogger, type Logger, type NormalizedRaceResult } from "@trb/shared";
import {
  computeQualityScore,
  decideEligibility,
  normalizeRecord,
  validateBatch,
  validateRecord,
  type QualityIssue,
  type QualityScore,
} from "@trb/integrity-engine";
import { defaultNaturalKey, type AdapterRegistry, type DiscoveryResult, type ExtractionContext, type RaceSourceAdapter, type SourceInput } from "./adapter";
import { PoliteFetcher, type SourceAccessPolicy } from "./http";
import type { Checkpoint, ImportRow, JobRecord, PipelineStore } from "./store";

export interface RunDeps {
  store: PipelineStore;
  registry: AdapterRegistry;
  fetcher?: PoliteFetcher;
  logger?: Logger;
  signal?: AbortSignal;
  /** Ganchos para testes (ex.: simular queda no meio do job). */
  hooks?: { afterPage?: (partitionKey: string, pagesDone: number) => void | Promise<void> };
}

export interface JobOutcome {
  jobId: string;
  status: JobRecord["status"];
  stats: Record<string, unknown>;
  quality?: QualityScore;
  issues: QualityIssue[];
}

/** Cria um job (PENDING) para uma entrada, escolhendo o adapter por detecção ou id. */
export async function createExtractionJob(
  deps: Pick<RunDeps, "store" | "registry">,
  input: SourceInput,
  opts: { adapterId?: string; mode?: JobRecord["mode"]; sampleLimit?: number | null } = {},
): Promise<{ job: JobRecord; adapter: RaceSourceAdapter }> {
  const adapter = opts.adapterId ? deps.registry.get(opts.adapterId) : deps.registry.detect(input);
  if (!adapter) throw new Error("Nenhum adapter reconhece esta fonte. Use o Extractor Studio para criar uma configuração.");
  const job = await deps.store.createJob({
    sourceId: adapter.sourceId,
    adapterId: adapter.id,
    adapterVersion: adapter.version,
    mode: opts.mode ?? "full",
    sampleLimit: opts.sampleLimit ?? null,
    inputUrl: input.url ?? null,
    inputFileName: input.file?.name ?? null,
  });
  return { job, adapter };
}

/**
 * Executa (ou RETOMA) um job: Bronze por checkpoints e depois Silver a partir do Bronze.
 * Seguro para reexecutar: páginas e registros já salvos não são duplicados.
 */
export async function runExtractionJob(jobId: string, input: SourceInput, deps: RunDeps): Promise<JobOutcome> {
  const { store, registry } = deps;
  const job = await store.getJob(jobId);
  if (!job) throw new Error(`job ${jobId} não existe`);
  if (job.status === "COMPLETED" || job.status === "CANCELLED" || job.status === "BLOCKED") {
    return { jobId, status: job.status, stats: job.stats, issues: [] };
  }
  const adapter = registry.get(job.adapterId);
  if (!adapter) throw new Error(`adapter ${job.adapterId} não registrado`);
  if (adapter.version !== job.adapterVersion) {
    await store.log(jobId, "warn", `adapter mudou de ${job.adapterVersion} para ${adapter.version}`, "ADAPTER_VERSION_CHANGED");
  }
  const source = await store.getSource(job.sourceId);
  if (!source) throw new Error(`fonte ${job.sourceId} não cadastrada`);
  const logger = (deps.logger ?? silentLogger).child({ jobId, sourceId: source.id, adapter: adapter.id });

  const policy: SourceAccessPolicy = { sourceId: source.id, policy: source.policy, reason: source.policyReason, minIntervalMs: source.minIntervalMs };

  // 1) Política da fonte: nada de requisição automatizada a fontes bloqueadas.
  if (input.url && policy.policy !== "ALLOWED" && policy.policy !== "LICENSED") {
    const reason = `Coleta automatizada não permitida (${policy.policy}): ${policy.reason ?? "sem revisão"}`;
    await store.log(jobId, "error", reason, "SOURCE_BLOCKED");
    await store.setJobStatus(jobId, "BLOCKED", { error: reason });
    return { jobId, status: "BLOCKED", stats: { reason }, issues: [] };
  }
  if (input.file && !input.url) {
    await store.log(jobId, "info", "Entrada por arquivo: registre a autorização de uso na fonte/configuração.", "FILE_INPUT");
  }

  await store.setJobStatus(jobId, "RUNNING");
  const fetcher = deps.fetcher ?? new PoliteFetcher();
  const ctx: ExtractionContext = { jobId, input, policy, fetch: (u) => fetcher.get(u, policy, deps.signal), logger, signal: deps.signal };

  let discovery: DiscoveryResult;
  try {
    discovery = await adapter.discover(ctx);
  } catch (err) {
    return fail(store, jobId, `Falha no discovery: ${msg(err)}`);
  }
  await store.log(jobId, "info", `Discovery: ${discovery.event.eventName} ${discovery.event.year}, ${discovery.partitions.length} partição(ões)`, "DISCOVERED", discovery);

  // 2) Bronze: extração paginada com checkpoint persistente.
  const sourceIssues: QualityIssue[] = [];
  let sampleBudget = job.mode === "sample" ? (job.sampleLimit ?? 100) : Infinity;
  const expected: Record<string, number | null> = {};

  for (const partition of discovery.partitions) {
    let cp: Checkpoint = (await store.getCheckpoint(jobId, partition.key)) ?? {
      partitionKey: partition.key, cursor: null, pagesDone: 0, recordsDone: 0, lastPageHash: null, completed: false, expectedTotal: partition.expectedTotal ?? null,
    };
    expected[partition.key] = cp.expectedTotal;
    if (cp.completed) continue;
    if (cp.pagesDone > 0) await store.log(jobId, "info", `Retomando ${partition.key} a partir do cursor ${cp.cursor ?? "(início)"}`, "RESUMED");

    while (sampleBudget > 0) {
      const current = await store.getJob(jobId);
      if (current?.status === "PAUSED" || current?.status === "CANCELLED") {
        await store.log(jobId, "info", `Job ${current.status.toLowerCase()} pelo operador`, current.status);
        return { jobId, status: current.status, stats: current.stats, issues: sourceIssues };
      }

      let page;
      try {
        page = await adapter.extractPage(ctx, partition, cp.cursor);
      } catch (err) {
        // Checkpoint já está salvo: o job pode ser retomado do ponto exato.
        return fail(store, jobId, `Falha em ${partition.key} (página ${cp.pagesDone + 1}): ${msg(err)}`);
      }

      const pageHash = sha256(page.rawDocument.bytes);
      if (cp.lastPageHash && pageHash === cp.lastPageHash && page.records.length > 0) {
        sourceIssues.push({ ruleCode: "REPEATED_PAGE", severity: "ERROR", message: `Página repetida em ${partition.key} (cursor ${cp.cursor}).` });
        await store.log(jobId, "error", "Página repetida: paginação quebrada na fonte", "REPEATED_PAGE");
        break;
      }
      if (adapter.expectedSchemaFingerprint && page.schemaFingerprint && page.schemaFingerprint !== adapter.expectedSchemaFingerprint) {
        sourceIssues.push({ ruleCode: "SCHEMA_CHANGED", severity: "BLOCKER", message: `Estrutura mudou em ${partition.key}`, details: { expected: adapter.expectedSchemaFingerprint, got: page.schemaFingerprint } });
        await store.log(jobId, "error", "Estrutura da fonte mudou: importação interrompida (Self-Healing necessário)", "SCHEMA_CHANGED", { got: page.schemaFingerprint });
        break;
      }
      if (page.records.length === 0 && page.nextCursor) {
        sourceIssues.push({ ruleCode: "EMPTY_PAGE", severity: "WARNING", message: `Página vazia no meio de ${partition.key}.` });
      }
      if (page.expectedTotal != null) expected[partition.key] = page.expectedTotal;

      const records = page.records.slice(0, Number.isFinite(sampleBudget) ? sampleBudget : undefined);
      sampleBudget -= records.length;
      await store.saveRawPage(
        jobId, source.id, partition.key, cp.cursor,
        { ...page.rawDocument, sha256: pageHash, adapterId: adapter.id, adapterVersion: adapter.version },
        records.map((record) => ({ record, sha256: sha256(JSON.stringify(record)) })),
      );
      cp = {
        partitionKey: partition.key,
        cursor: page.nextCursor,
        pagesDone: cp.pagesDone + 1,
        recordsDone: cp.recordsDone + records.length,
        lastPageHash: pageHash,
        completed: page.nextCursor === null,
        expectedTotal: expected[partition.key] ?? null,
      };
      await store.saveCheckpoint(jobId, cp);
      await deps.hooks?.afterPage?.(partition.key, cp.pagesDone);
      if (cp.completed) break;
    }
  }

  // 3) Silver a partir do Bronze (reconstruível).
  return processBronze(jobId, adapter, discovery, deps, { sourceIssues, expected, isOfficial: source.isOfficial });
}

/** Reprocessa o Bronze de um job sem nova coleta (ex.: regra de normalização mudou). */
export async function reprocessJob(jobId: string, discovery: DiscoveryResult, deps: RunDeps): Promise<JobOutcome> {
  const job = await deps.store.getJob(jobId);
  if (!job) throw new Error("job inexistente");
  const adapter = deps.registry.get(job.adapterId)!;
  const source = await deps.store.getSource(job.sourceId);
  await deps.store.setJobStatus(jobId, "RUNNING");
  return processBronze(jobId, adapter, discovery, deps, { sourceIssues: [], expected: {}, isOfficial: source?.isOfficial ?? false });
}

async function processBronze(
  jobId: string,
  adapter: RaceSourceAdapter,
  discovery: DiscoveryResult,
  deps: RunDeps,
  st: { sourceIssues: QualityIssue[]; expected: Record<string, number | null>; isOfficial: boolean },
): Promise<JobOutcome> {
  const { store } = deps;
  const raws = await store.listRawResults(jobId);
  const partitions = new Map(discovery.partitions.map((p) => [p.key, p]));
  const extractedAt = new Date().toISOString();

  const normalized: Array<{ result: NormalizedRaceResult; rawId: string; naturalKey: string }> = [];
  const marks: Array<{ id: string; status: "NORMALIZED" | "FAILED" | "SKIPPED"; error?: string }> = [];
  for (const raw of raws) {
    const partition = partitions.get(raw.partitionKey);
    if (!partition) {
      marks.push({ id: raw.id, status: "SKIPPED", error: "partição desconhecida" });
      continue;
    }
    const out = normalizeRecord(adapter.mapRecord(raw.record, partition), {
      sourceId: adapter.sourceId,
      eventKey: discovery.event.eventKey,
      editionKey: discovery.event.editionKey,
      distanceKey: partition.distanceKey,
      sourceUrl: raw.rawDocumentUrl,
      sourceRecordHash: raw.recordSha256,
      adapterId: adapter.id,
      adapterVersion: adapter.version,
      extractedAt,
      officialSource: st.isOfficial,
    });
    if (!out.ok) {
      marks.push({ id: raw.id, status: "FAILED", error: out.error });
      continue;
    }
    marks.push({ id: raw.id, status: "NORMALIZED" });
    normalized.push({ result: out.value, rawId: raw.id, naturalKey: `${partition.distanceKey}|${(adapter.naturalKey ?? defaultNaturalKey)(out.value)}` });
  }
  await store.markRawNormalization(marks);
  const normFailures = marks.filter((m) => m.status === "FAILED").length;

  // Deduplicação dentro do job (resultado, não atleta).
  const byKey = new Map<string, (typeof normalized)[number]>();
  const dedupIssues: QualityIssue[] = [];
  for (const n of normalized) {
    const prev = byKey.get(n.naturalKey);
    if (!prev) byKey.set(n.naturalKey, n);
    else if (prev.result.contentHash === n.result.contentHash) dedupIssues.push({ ruleCode: "DUPLICATE_RECORD", severity: "INFO", message: `Registro repetido na fonte (${n.naturalKey}); mantido um.` });
    else dedupIssues.push({ ruleCode: "DUPLICATE_BIB", severity: "ERROR", message: `Chave ${n.naturalKey} com dados divergentes; mantido o primeiro, divergência registrada.`, details: { kept: prev.result.contentHash, other: n.result.contentHash } });
  }
  const unique = [...byKey.values()];
  const records = unique.map((u) => u.result);

  // Volume: extraídos vs total anunciado.
  for (const [pk, exp] of Object.entries(st.expected)) {
    if (!exp) continue;
    const distanceKey = partitions.get(pk)?.distanceKey;
    const got = unique.filter((u) => u.result.distanceKey === distanceKey).length;
    if (got !== exp) st.sourceIssues.push({ ruleCode: "VOLUME_DIVERGENCE", severity: Math.abs(got - exp) / exp > 0.02 ? "ERROR" : "WARNING", message: `${pk}: ${got} extraídos, fonte anuncia ${exp}.`, details: { got, expected: exp } });
  }

  const recordIssues = records.map((r, i) => validateRecord(r, i));
  const batchIssues = validateBatch(records);
  const allIssues = [...st.sourceIssues, ...dedupIssues, ...recordIssues.flat(), ...batchIssues];
  const quality = computeQualityScore(records, allIssues, { sourceReliability: st.isOfficial ? 1 : 0.5, expectedTotal: sumOrNull(Object.values(st.expected)) });

  const blockingSource = st.sourceIssues.filter((i) => i.severity === "BLOCKER" || i.severity === "ERROR");
  const stats: Record<string, unknown> = {
    rawRecords: raws.length,
    normalized: normalized.length,
    normalizationFailures: normFailures,
    duplicatesRemoved: normalized.length - unique.length,
    unique: unique.length,
    expected: st.expected,
    qualityScore: quality.score,
    issuesBySeverity: countBy(allIssues, (i) => i.severity),
  };

  if (blockingSource.length > 0) {
    // Não importa dados potencialmente incorretos; Bronze fica preservado para reprocessar.
    await store.saveJobIssues(jobId, null, allIssues.slice(0, 2000));
    const error = `Importação retida: ${blockingSource.map((i) => i.ruleCode).join(", ")}`;
    await store.setJobStatus(jobId, "FAILED", { error, stats });
    return { jobId, status: "FAILED", stats, quality, issues: allIssues };
  }

  const declaredMm: Record<string, number | null> = {};
  for (const p of discovery.partitions) declaredMm[p.distanceKey] = records.find((r) => r.distanceKey === p.distanceKey)?.declaredDistanceMm ?? null;
  const { editionId, distanceIds } = await store.upsertEdition(adapter.sourceId, discovery.event, discovery.partitions, declaredMm);

  const extraByIndex = new Map<number, QualityIssue[]>();
  for (const i of batchIssues) if (i.index !== undefined) extraByIndex.set(i.index, [...(extraByIndex.get(i.index) ?? []), i]);
  const rows: ImportRow[] = unique.map((u, i) => {
    const issues = [...recordIssues[i]!, ...(extraByIndex.get(i) ?? [])];
    const d = decideEligibility(u.result, issues);
    return { result: { ...u.result, resultVerificationStatus: d.resultVerificationStatus, rankingEligible: d.eligible }, naturalKey: u.naturalKey, rawResultId: u.rawId, eligible: d.eligible, reasons: d.reasons, issues };
  });
  const summary = await store.importResults(jobId, editionId, distanceIds, rows);
  await store.saveJobIssues(jobId, editionId, [...st.sourceIssues, ...dedupIssues, ...batchIssues.filter((i) => i.index === undefined)]);

  const finalStats = { ...stats, import: summary, eligible: rows.filter((r) => r.eligible).length, quality };
  await store.setJobStatus(jobId, "COMPLETED", { stats: finalStats, editionId });
  await store.log(jobId, "info", `Concluído: ${summary.inserted} novos, ${summary.updated} atualizados, ${summary.unchanged} iguais`, "COMPLETED");
  return { jobId, status: "COMPLETED", stats: finalStats, quality, issues: allIssues };
}

async function fail(store: PipelineStore, jobId: string, error: string): Promise<JobOutcome> {
  await store.log(jobId, "error", error, "JOB_FAILED");
  await store.setJobStatus(jobId, "FAILED", { error });
  return { jobId, status: "FAILED", stats: { error }, issues: [] };
}
const msg = (e: unknown) => (e instanceof Error ? e.message : String(e));
function countBy<T>(xs: T[], k: (x: T) => string) {
  const out: Record<string, number> = {};
  for (const x of xs) out[k(x)] = (out[k(x)] ?? 0) + 1;
  return out;
}
function sumOrNull(xs: Array<number | null>): number | null {
  const v = xs.filter((x): x is number => typeof x === "number");
  return v.length ? v.reduce((a, b) => a + b, 0) : null;
}
