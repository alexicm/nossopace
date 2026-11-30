import "server-only";
import { z } from "zod";
import { nameKey } from "@trb/shared";
import { db } from "@/lib/server/db";

/**
 * "Não achei minha prova": o corredor informa prova + tempo (+ comprovante). Fica EM CONFERÊNCIA.
 * Ao aprovar, a equipe cria (ou reaproveita) a prova, grava o resultado com fonte "athlete_reported" (tempo publicado),
 * liga à carteirinha e, se marcar "entra no ranking", publica a edição.
 */
export const MARK_DIST = { "5K": "5 km", "10K": "10 km", HALF_MARATHON: "21 km (meia)", MARATHON: "42 km (maratona)", OUTRA: "outra distância" } as const;
const KM: Record<string, number> = { "5K": 5, "10K": 10, HALF_MARATHON: 21.0975, MARATHON: 42.195 };
// Limites de bom senso (em minutos): fora disso, provavelmente digitou errado.
const BOUNDS: Record<string, [number, number]> = { "5K": [12, 180], "10K": [26, 240], HALF_MARATHON: [57, 420], MARATHON: [120, 600] };

export const markSchema = z.object({
  eventName: z.string().trim().min(3, "Nome da prova").max(140),
  eventDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Data da prova"),
  city: z.string().trim().max(80).optional().transform((v) => v || null),
  uf: z.string().trim().toUpperCase().regex(/^[A-Z]{2}$/, "Estado").optional().or(z.literal("")).transform((v) => v || null),
  distance: z.enum(["5K", "10K", "HALF_MARATHON", "MARATHON", "OUTRA"]),
  distanceKm: z.coerce.number().positive().max(250).nullable().optional().transform((v) => v ?? null),
  competitiveSex: z.enum(["F", "M"], { message: "Escolha a categoria (feminino ou masculino)" }),
  h: z.coerce.number().int().min(0).max(23), m: z.coerce.number().int().min(0).max(59), s: z.coerce.number().int().min(0).max(59),
  bib: z.string().trim().max(12).optional().transform((v) => v || null),
  proofDocumentId: z.string().uuid().nullable().optional().transform((v) => v ?? null),
  note: z.string().trim().max(500).optional().transform((v) => v || null),
}).superRefine((v, ctx) => {
  const d = new Date(v.eventDate + "T12:00");
  if (Number.isNaN(d.getTime()) || d > new Date() || d.getFullYear() < 2000) ctx.addIssue({ code: "custom", path: ["eventDate"], message: "A data precisa ser de uma prova que já aconteceu" });
  if (v.distance === "OUTRA" && !v.distanceKm) ctx.addIssue({ code: "custom", path: ["distanceKm"], message: "Quantos km?" });
  const min = v.h * 60 + v.m + v.s / 60;
  if (min <= 0) ctx.addIssue({ code: "custom", path: ["h"], message: "Informe o tempo" });
  const b = BOUNDS[v.distance];
  if (b && (min < b[0] || min > b[1])) ctx.addIssue({ code: "custom", path: ["h"], message: "Esse tempo parece estranho para essa distância. Confira horas e minutos." });
});

export async function reportMark(athleteId: string, v: z.output<typeof markSchema>) {
  const d = await db();
  if (v.proofDocumentId) {
    const [doc] = await d.query(`select 1 from athlete_documents where id = $1 and athlete_id = $2 and deleted_at is null`, [v.proofDocumentId, athleteId]);
    if (!doc) throw new Error("Comprovante inválido");
  }
  const [{ n }] = (await d.query<{ n: number }>(`select count(*)::int n from reported_marks where athlete_id = $1 and status = 'EM_CONFERENCIA'`, [athleteId])) as [{ n: number }];
  if (n >= 20) throw new Error("Você já tem 20 marcas em conferência. Aguarde a equipe.");
  const ms = ((v.h * 60 + v.m) * 60 + v.s) * 1000;
  const [r] = await d.query<{ id: string }>(
    `insert into reported_marks (athlete_id, event_name, event_date, city, uf, distance, distance_km, time_ms, bib, proof_document_id, note, competitive_sex)
     values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12) returning id`,
    [athleteId, v.eventName, v.eventDate, v.city, v.uf, v.distance, v.distance === "OUTRA" ? v.distanceKm : null, ms, v.bib, v.proofDocumentId, v.note, v.competitiveSex]);
  return r!.id;
}

export async function myReportedMarks(athleteId: string) {
  return (await db()).query<Record<string, unknown>>(
    `select id, event_name, event_date::text event_date, city, uf, distance, distance_km, time_ms, status, review_note, in_ranking, created_at::text created_at
       from reported_marks where athlete_id = $1 order by created_at desc limit 50`, [athleteId]);
}

// ---------- Painel ----------
export async function listReportedMarks(status: "EM_CONFERENCIA" | "APROVADA" | "RECUSADA") {
  return (await db()).query<Record<string, unknown>>(
    `select m.*, m.event_date::text event_date_s, m.created_at::text created_s, a.display_name, i.registration_number, p.id profile_id,
            d.name proof_name, d.mime proof_mime,
            (select count(*)::int from reported_marks o where lower(o.event_name) = lower(m.event_name) and extract(year from o.event_date) = extract(year from m.event_date)) same_event
       from reported_marks m join athletes a on a.id = m.athlete_id left join athlete_identities i on i.athlete_id = a.id
       left join profiles p on p.athlete_id = a.id left join athlete_documents d on d.id = m.proof_document_id
      where m.status = $1 order by m.created_at ${status === "EM_CONFERENCIA" ? "asc" : "desc"} limit 200`, [status]);
}

const slugify = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "").slice(0, 80);

export async function approveMark(id: string, actor: string, opts: { inRanking: boolean; eventName?: string | null; note?: string | null }) {
  const d = await db();
  return d.transaction(async (tx) => {
    const [m] = await tx.query<Record<string, unknown>>(
      `select m.*, m.event_date::text event_date_s, a.display_name from reported_marks m join athletes a on a.id = m.athlete_id where m.id = $1 for update`, [id]);
    if (!m) throw new Error("Marca não encontrada");
    if (m.status !== "EM_CONFERENCIA") throw new Error("Esta marca já foi decidida");
    const name = (opts.eventName || String(m.event_name)).trim();
    const year = Number(String(m.event_date_s).slice(0, 4));
    const city = (m.city as string) ?? null; const uf = m.uf ? String(m.uf).trim() : null;
    const [ev] = await tx.query<{ id: string }>(
      `insert into race_events (slug, name, city, state) values ($1,$2,$3,$4) on conflict (slug) do update set name = race_events.name returning id`, [slugify(name), name, city, uf]);
    let [ed] = await tx.query<{ id: string; published: boolean }>(`select id, published from race_editions where event_id = $1 and year = $2 order by created_at limit 1`, [ev!.id, year]);
    if (!ed) {
      [ed] = await tx.query<{ id: string; published: boolean }>(
        `insert into race_editions (event_id, year, event_date, city, state, status, published) values ($1,$2,$3,$4,$5,'RESULTS_AVAILABLE',$6) returning id, published`,
        [ev!.id, year, m.event_date_s, city, uf, opts.inRanking]);
    } else if (opts.inRanking && !ed.published) {
      await tx.query(`update race_editions set published = true where id = $1`, [ed.id]);
    }
    const std = m.distance === "OUTRA" ? null : String(m.distance);
    const km = std ? KM[std]! : Number(m.distance_km);
    const label = std ? (std === "HALF_MARATHON" ? "21K" : std === "MARATHON" ? "42K" : std) : `${km} km`;
    const [dist] = await tx.query<{ id: string }>(
      `insert into race_distances (edition_id, source_key, label, declared_distance_mm, standard_distance) values ($1,$2,$3,$4,$5)
       on conflict (edition_id, source_key) do update set label = race_distances.label returning id`, [ed!.id, label, label, Math.round(km * 1_000_000), std]);
    const display = String(m.display_name);
    const sex = String(m.competitive_sex);
    const [res] = await tx.query<{ id: string }>(
      `insert into race_results (edition_id, distance_id, source_id, natural_key, athlete_id, original_athlete_name, normalized_athlete_name, athlete_name_key, bib_number,
         competitive_sex, sport_class, reported_time_ms, finish_status, ranking_eligible, identity_verification_status, result_verification_status, athlete_city, athlete_state,
         source_url, source_record_hash, content_hash, adapter_id, adapter_version, extracted_at)
       values ($1,$2,'athlete_reported',$3,$4,$5,$5,$6,$7,$8,'OPEN',$9,'FINISHED',$10,'VALIDATED','VALIDATED',$11,$12,'https://nossopace.vercel.app/marca-informada',$13,$13,'athlete_reported','1',now())
       returning id`,
      [ed!.id, dist!.id, `reported-${id}`, m.athlete_id, display, nameKey(display), m.bib, sex, m.time_ms, opts.inRanking && sex !== "UNKNOWN", city, uf, `reported:${id}`]);
    await tx.query(`insert into result_claims (athlete_id, result_id, status, evidence, reviewed_by) values ($1,$2,'APPROVED',$3,$4) on conflict do nothing`,
      [m.athlete_id, res!.id, JSON.stringify({ reportedMark: id, proofDocumentId: m.proof_document_id }), actor]);
    await tx.query(`update reported_marks set status = 'APROVADA', result_id = $2, in_ranking = $3, review_note = $4, reviewed_by = $5, reviewed_at = now() where id = $1`,
      [id, res!.id, opts.inRanking, opts.note ?? null, actor]);
    return { resultId: res!.id, editionId: ed!.id, inRanking: opts.inRanking };
  });
}

export async function rejectMark(id: string, actor: string, note: string) {
  const d = await db();
  const [m] = await d.query<{ status: string }>(`select status from reported_marks where id = $1`, [id]);
  if (!m) throw new Error("Marca não encontrada");
  if (m.status !== "EM_CONFERENCIA") throw new Error("Esta marca já foi decidida");
  await d.query(`update reported_marks set status = 'RECUSADA', review_note = $2, reviewed_by = $3, reviewed_at = now() where id = $1`, [id, note, actor]);
}

/** Comprovante anexado a uma marca (o corredor escolheu mostrar este documento à equipe). */
export async function markProof(id: string) {
  const [r] = await (await db()).query<{ storage_path: string; mime: string; name: string }>(
    `select d.storage_path, d.mime, d.name from reported_marks m join athlete_documents d on d.id = m.proof_document_id where m.id = $1 and d.deleted_at is null`, [id]);
  return r ?? null;
}
