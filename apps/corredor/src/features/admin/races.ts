import "server-only";
import { resolve } from "node:path";
import { z } from "zod";
import { PgPipelineStore } from "@trb/database";
import { createExtractionJob, runExtractionJob } from "@trb/extraction-engine";
import { createDefaultRegistry, fileTableConfigSchema, parseTable, CANONICAL_FIELDS } from "@trb/adapters";
import { db } from "@/lib/server/db";

/** Corridas e resultados no painel: eventos/edições, publicação, guia editorial, fontes e importação por arquivo. */

export const EDITION_STATUS: Record<string, string> = {
  DISCOVERED: "descoberta", PENDING_REVIEW: "a revisar", SCHEDULED: "agendada", CONFIRMED: "data confirmada", COMPLETED: "aconteceu",
  RESULTS_PENDING: "esperando resultados", RESULTS_AVAILABLE: "resultados saíram", EXTRACTION_PENDING: "importação pendente",
  IMPORTED: "resultados importados", UPDATED: "atualizada", CANCELLED: "cancelada",
};
export const STD: Record<string, string> = { "5K": "5 km", "10K": "10 km", HALF_MARATHON: "21 km (meia)", MARATHON: "42 km (maratona)" };

export async function listEditions(f: { q?: string; pub?: string; year?: string; uf?: string }) {
  const where: string[] = []; const params: unknown[] = [];
  if (f.q) { params.push(`%${f.q.toLowerCase()}%`); where.push(`lower(ev.name) like $${params.length}`); }
  if (f.pub === "1") where.push(`ed.published`);
  if (f.pub === "0") where.push(`not ed.published`);
  if (f.year) { params.push(Number(f.year)); where.push(`ed.year = $${params.length}`); }
  if (f.uf) { params.push(f.uf); where.push(`coalesce(ed.state, ev.state) = $${params.length}`); }
  return (await db()).query<Record<string, unknown>>(
    `select ed.id, ev.id event_id, ev.name, ev.slug, ed.year, ed.event_date::text event_date, coalesce(ed.city, ev.city) city, coalesce(ed.state, ev.state) uf,
            ed.status, ed.published, ed.timing_company,
            (select count(*)::int from race_results r where r.edition_id = ed.id) results,
            (select string_agg(coalesce(d.standard_distance, d.label), ' · ' order by d.declared_distance_mm) from race_distances d where d.edition_id = ed.id) distances
       from race_editions ed join race_events ev on ev.id = ed.event_id
       ${where.length ? `where ${where.join(" and ")}` : ""} order by coalesce(ed.event_date, make_date(ed.year, 1, 1)) desc limit 300`, params);
}

export async function getEdition(id: string) {
  const d = await db();
  const [e] = await d.query<Record<string, unknown>>(
    `select ed.*, ed.event_date::text event_date_s, ev.name event_name, ev.slug, ev.website, ev.city event_city, ev.state event_state
       from race_editions ed join race_events ev on ev.id = ed.event_id where ed.id = $1`, [id]);
  if (!e) return null;
  const [distances, reviews, jobs] = await Promise.all([
    d.query<Record<string, unknown>>(`select d.id, d.label, d.standard_distance, d.declared_distance_mm, (select count(*)::int from race_results r where r.distance_id = d.id) results from race_distances d where d.edition_id = $1 order by d.declared_distance_mm nulls last`, [id]),
    d.query<Record<string, unknown>>(`select decision, reviewer, comment, created_at::text created_at from verification_reviews where entity_type = 'race_edition' and entity_id = $1 order by created_at desc limit 20`, [id]),
    d.query<Record<string, unknown>>(`select id, status, input_file_name, created_at::text created_at, stats from extraction_jobs where edition_id = $1 order by created_at desc limit 10`, [id]),
  ]);
  return { ...e, distances, reviews, jobs } as Record<string, unknown> & { distances: Record<string, unknown>[]; reviews: Record<string, unknown>[]; jobs: Record<string, unknown>[] };
}

const slugify = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "").slice(0, 80);
const optStr = (max: number) => z.string().trim().max(max).optional().transform((v) => v || null);
export const editionSchema = z.object({
  eventName: z.string().trim().min(3, "Nome da corrida").max(120),
  website: optStr(200),
  year: z.coerce.number().int().min(1990).max(2100),
  eventDate: z.string().optional().transform((v) => v || null).refine((v) => !v || /^\d{4}-\d{2}-\d{2}$/.test(v), "Data inválida"),
  city: optStr(80),
  uf: z.string().optional().transform((v) => (v ?? "").toUpperCase() || null).refine((v) => !v || /^[A-Z]{2}$/.test(v), "Estado com 2 letras"),
  timingCompany: optStr(80),
  registrationUrl: optStr(300),
  resultsUrl: optStr(300),
  status: z.enum(Object.keys(EDITION_STATUS) as [string, ...string[]]),
});

/** Cria evento+edição (ou atualiza a edição e o evento dela). */
export async function saveEdition(input: z.output<typeof editionSchema>, editionId?: string) {
  const d = await db();
  return d.transaction(async (tx) => {
    if (editionId) {
      const [e] = await tx.query<{ event_id: string }>(`select event_id from race_editions where id = $1`, [editionId]);
      if (!e) throw new Error("Edição não encontrada");
      await tx.query(`update race_events set name = $2, website = $3, city = coalesce($4, city), state = coalesce($5, state) where id = $1`, [e.event_id, input.eventName, input.website, input.city, input.uf]);
      await tx.query(`update race_editions set year=$2, event_date=$3, city=$4, state=$5, timing_company=$6, registration_url=$7, results_url=$8, status=$9 where id=$1`,
        [editionId, input.year, input.eventDate, input.city, input.uf, input.timingCompany, input.registrationUrl, input.resultsUrl, input.status]);
      return editionId;
    }
    const slug = slugify(input.eventName);
    const [ev] = await tx.query<{ id: string }>(
      `insert into race_events (slug, name, city, state, website) values ($1,$2,$3,$4,$5) on conflict (slug) do update set website = coalesce(excluded.website, race_events.website) returning id`,
      [slug, input.eventName, input.city, input.uf, input.website]);
    const [ed] = await tx.query<{ id: string }>(
      `insert into race_editions (event_id, year, event_date, city, state, timing_company, registration_url, results_url, status) values ($1,$2,$3,$4,$5,$6,$7,$8,$9) returning id`,
      [ev!.id, input.year, input.eventDate, input.city, input.uf, input.timingCompany, input.registrationUrl, input.resultsUrl, input.status]);
    return ed!.id;
  });
}

const KM: Record<string, number> = { "5K": 5, "10K": 10, HALF_MARATHON: 21.0975, MARATHON: 42.195 };
export async function addDistance(editionId: string, label: string, std: string | null, km: number | null) {
  const mm = std && KM[std] ? Math.round(KM[std]! * 1_000_000) : km ? Math.round(km * 1_000_000) : null;
  await (await db()).query(`insert into race_distances (edition_id, source_key, label, declared_distance_mm, standard_distance) values ($1,$2,$3,$4,$5) on conflict (edition_id, source_key) do nothing`,
    [editionId, (std ?? label).slice(0, 40), label.slice(0, 40), mm, std]);
}

/** Publicar/despublicar no ranking: decisão registrada (verification_reviews) com motivo. */
export async function setPublished(editionId: string, publish: boolean, reviewer: string, comment: string | null) {
  const d = await db();
  const [before] = await d.query<{ published: boolean }>(`select published from race_editions where id = $1`, [editionId]);
  if (!before) throw new Error("Edição não encontrada");
  await d.transaction(async (tx) => {
    await tx.query(`update race_editions set published = $2 where id = $1`, [editionId, publish]);
    await tx.query(`insert into verification_reviews (entity_type, entity_id, decision, reviewer, comment) values ('race_edition',$1,$2,$3,$4)`, [editionId, publish ? "PUBLISH" : "UNPUBLISH", reviewer, comment]);
  });
  return { before, after: { published: publish, comment } };
}

// ---------- Guia editorial ----------
export async function listGuideEntries(category: string) {
  return (await db()).query<Record<string, unknown>>(
    `select e.id, e.position, e.label, e.city, e.state, e.rp_rating, e.highlight, ev.name event_name, ev.slug event_slug
       from race_guide_entries e join race_guides g on g.id = e.guide_id left join race_events ev on ev.id = e.event_id
      where g.slug = 'melhores-corridas-2026' and e.category = $1 order by e.position`, [category]);
}
export async function updateGuideEntry(id: string, v: { label: string; city: string | null; state: string | null; rp: number | null; highlight: string | null; eventSlug: string | null }) {
  const d = await db();
  const [before] = await d.query<Record<string, unknown>>(`select label, city, state, rp_rating, highlight, event_id from race_guide_entries where id = $1`, [id]);
  if (!before) throw new Error("Entrada não encontrada");
  const [ev] = v.eventSlug ? await d.query<{ id: string }>(`select id from race_events where slug = $1`, [v.eventSlug]) : [];
  if (v.eventSlug && !ev) throw new Error("Evento não encontrado (confira o identificador)");
  await d.query(`update race_guide_entries set label=$2, city=$3, state=$4, rp_rating=$5, highlight=$6, event_id=$7 where id=$1`, [id, v.label, v.city, v.state, v.rp, v.highlight, ev?.id ?? null]);
  return { before, after: v };
}

// ---------- Fontes ----------
export const POLICY: Record<string, [string, "ok" | "wait" | "bad" | "info" | "mute"]> = {
  ALLOWED: ["pode coletar", "ok"], LICENSED: ["com licença", "info"], MANUAL_UPLOAD_ONLY: ["só por arquivo", "wait"], BLOCKED: ["proibido", "bad"], UNREVIEWED: ["não revisada", "mute"],
};
export async function listSources() {
  return (await db()).query<Record<string, unknown>>(`select id, name, kind, base_url, collection_policy, policy_reason, policy_evidence_url, policy_reviewed_at::text policy_reviewed_at from data_sources order by name`);
}
export async function setSourcePolicy(id: string, policy: string, reason: string) {
  const d = await db();
  const [before] = await d.query<Record<string, unknown>>(`select collection_policy, policy_reason from data_sources where id = $1`, [id]);
  if (!before) throw new Error("Fonte não encontrada");
  await d.query(`update data_sources set collection_policy = $2, policy_reason = $3, policy_reviewed_at = now() where id = $1`, [id, policy, reason]);
  return { before, after: { collection_policy: policy, policy_reason: reason } };
}

// ---------- Importação por arquivo ----------
export const FIELD_LABEL: Record<(typeof CANONICAL_FIELDS)[number], string> = {
  externalResultId: "id do resultado", athleteName: "nome do corredor", bibNumber: "número de peito", sex: "sexo", category: "categoria", distanceLabel: "distância",
  grossTime: "tempo bruto", netTime: "tempo líquido", officialTime: "tempo oficial", reportedTime: "tempo (sem dizer qual)", pace: "ritmo",
  overallRank: "posição geral", genderRank: "posição por sexo", categoryRank: "posição na categoria", status: "situação (DNF…)", teamName: "equipe",
  city: "cidade", state: "estado", nationality: "país", age: "idade", birthYear: "ano de nascimento",
};
const GUESS: [RegExp, (typeof CANONICAL_FIELDS)[number]][] = [
  [/^(nome|atleta|corredor|name)/i, "athleteName"], [/(peito|num(ero)?$|n[ºo°]|bib|dorsal)/i, "bibNumber"], [/^(sexo|g[eê]nero|sex)/i, "sex"],
  [/(categ|faixa)/i, "category"], [/(dist|modal|prova|percurso)/i, "distanceLabel"], [/(bruto|gross|tempo total)/i, "grossTime"], [/(l[ií]quido|net|chip)/i, "netTime"],
  [/(oficial|official)/i, "officialTime"], [/^tempo$|^time$/i, "reportedTime"], [/(ritmo|pace|m[eé]dia)/i, "pace"], [/(class.*geral|pos.*geral|^geral$|^pos(i[cç][aã]o)?$|overall)/i, "overallRank"],
  [/(class.*sexo|pos.*sexo)/i, "genderRank"], [/(class.*cat|pos.*cat)/i, "categoryRank"], [/(equipe|assessoria|team|clube)/i, "teamName"], [/^cidade|city/i, "city"],
  [/^(uf|estado|state)$/i, "state"], [/^idade|^age$/i, "age"], [/(nasc|birth)/i, "birthYear"], [/(status|situa)/i, "status"],
];
export function guessMapping(headers: string[]) {
  const out: Partial<Record<(typeof CANONICAL_FIELDS)[number], string>> = {};
  for (const h of headers) for (const [re, f] of GUESS) if (re.test(h.trim()) && !out[f]) { out[f] = h; break; }
  return out;
}

export async function previewFile(bytes: Uint8Array, name: string, delimiter?: string) {
  const format = /\.xlsx$/i.test(name) ? "xlsx" : /\.json$/i.test(name) ? "json" : "csv";
  const rows = await parseTable(bytes, { format, csv: format === "csv" ? { delimiter: delimiter || undefined, encoding: "utf-8" } : undefined, headerRow: 1 } as never);
  const headers = rows.length ? Object.keys(rows[0]!) : [];
  return { format, total: rows.length, headers, sample: rows.slice(0, 5), guess: guessMapping(headers) };
}

/** Roda a importação (mesmo motor da CLI do worker): cria o job, importa e devolve o resultado. A edição entra NÃO publicada. */
export async function runFileImport(bytes: Uint8Array, name: string, config: unknown, requestedBy: string) {
  const cfg = fileTableConfigSchema.parse(config);
  const store = new PgPipelineStore(await db(), { rawDir: process.env.VERCEL ? "/tmp/raw" : resolve(process.cwd(), "../../data/raw") });
  const registry = createDefaultRegistry();
  const input = { file: { name, bytes }, config: cfg };
  const { job } = await createExtractionJob({ store, registry }, input, { adapterId: "file-table", mode: "full" });
  await (await db()).query(`update extraction_jobs set requested_by = $2 where id = $1`, [job.id, requestedBy]);
  const out = await runExtractionJob(job.id, input, { store, registry });
  return { jobId: job.id, status: out.status, stats: out.stats, quality: out.quality ?? null, issues: out.issues.length };
}

export async function listJobs() {
  return (await db()).query<Record<string, unknown>>(
    `select j.id, j.status, j.input_file_name, j.input_url, j.source_id, j.requested_by, j.created_at::text created_at, j.stats, j.error, ev.name event, ed.year, ed.id edition_id
       from extraction_jobs j left join race_editions ed on ed.id = j.edition_id left join race_events ev on ev.id = ed.event_id order by j.created_at desc limit 50`);
}
export async function getJob(id: string) {
  const d = await db();
  const [j] = await d.query<Record<string, unknown>>(
    `select j.*, j.created_at::text created_s, j.finished_at::text finished_s, ev.name event, ed.year from extraction_jobs j left join race_editions ed on ed.id = j.edition_id left join race_events ev on ev.id = ed.event_id where j.id = $1`, [id]);
  if (!j) return null;
  const [logs, issues] = await Promise.all([
    d.query<Record<string, unknown>>(`select level, code, message, created_at::text created_at from extraction_logs where job_id = $1 order by id desc limit 80`, [id]),
    d.query<Record<string, unknown>>(`select severity, rule_code, message, status from quality_issues where job_id = $1 order by created_at desc limit 80`, [id]),
  ]);
  return { ...j, logs, issues } as Record<string, unknown> & { logs: Record<string, unknown>[]; issues: Record<string, unknown>[] };
}

export const JOB: Record<string, ["ok" | "wait" | "bad" | "mute" | "info", string]> = {
  COMPLETED: ["ok", "terminou"], RUNNING: ["info", "rodando"], PENDING: ["wait", "na fila"], PAUSED: ["wait", "pausada"], FAILED: ["bad", "falhou"], CANCELLED: ["mute", "cancelada"], BLOCKED: ["bad", "bloqueada (fonte proibida)"],
};
