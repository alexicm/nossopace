import "server-only";
import { nameKey } from "@trb/shared";
import { db } from "@/lib/server/db";
import type { ValidatedResult } from "./badges";

export interface Candidate {
  id: string;
  name: string;
  event: string;
  year: number;
  date: string | null;
  distance: string;
  timeMs: number | null;
  category: string | null;
  place: string | null;
  team: string | null;
  similarity: number;
  claim: "mine-pending" | "mine-approved" | "mine-rejected" | "taken" | null;
}

/**
 * Candidatos de correspondência: similaridade de nome (pg_trgm) SÓ para sugerir.
 * O número de peito não é exibido: ele é a evidência que o atleta precisa informar.
 */
export async function findCandidates(athleteId: string, query: string | null): Promise<Candidate[]> {
  const d = await db();
  const [a] = await d.query<{ name_key: string }>(`select name_key from athletes where id = $1`, [athleteId]);
  const key = nameKey(query && query.trim().length >= 3 ? query : a?.name_key ?? "");
  if (key.length < 3) return [];
  const rows = await d.query<Record<string, unknown>>(
    `select r.id, r.normalized_athlete_name, ev.name event, ed.year, ed.event_date::text date, dist.label distance,
            coalesce(r.official_time_ms, r.gross_time_ms, r.net_time_ms, r.reported_time_ms) t, r.original_category, r.athlete_city, r.athlete_state,
            r.original_team_name, similarity(r.athlete_name_key, $1) sim,
            (select c.status from result_claims c where c.result_id = r.id and c.athlete_id = $2) my_status,
            (r.athlete_id is not null and r.athlete_id <> $2) or exists(select 1 from result_claims c where c.result_id = r.id and c.athlete_id <> $2 and c.status = 'APPROVED') taken
       from race_results r join race_editions ed on ed.id = r.edition_id join race_events ev on ev.id = ed.event_id join race_distances dist on dist.id = r.distance_id
      where (r.athlete_name_key % $1 or r.athlete_name_key like '%' || $1 || '%') and r.finish_status = 'FINISHED'
      order by sim desc, ed.event_date desc nulls last limit 30`, [key, athleteId]);
  return rows.map((r) => ({
    id: String(r.id), name: String(r.normalized_athlete_name), event: String(r.event), year: Number(r.year), date: (r.date as string) ?? null,
    distance: String(r.distance), timeMs: r.t == null ? null : Number(r.t), category: (r.original_category as string) ?? null,
    place: r.athlete_city ? `${r.athlete_city}${r.athlete_state ? ` · ${r.athlete_state}` : ""}` : null, team: (r.original_team_name as string) ?? null,
    similarity: Number(r.sim),
    claim: r.my_status === "PENDING" || r.my_status === "EVIDENCE_REQUESTED" ? "mine-pending" : r.my_status === "APPROVED" ? "mine-approved" : r.my_status === "REJECTED" ? "mine-rejected" : r.taken ? "taken" : null,
  }));
}

/**
 * Pedido de vínculo. Evidência mínima: número de peito informado pelo atleta (comparado no servidor, sem revelar o correto).
 * Status sempre PENDING: aprovação é humana (admin). Nenhuma associação automática.
 */
export async function submitClaim(athleteId: string, resultId: string, bib: string, note: string, documentId: string | null): Promise<{ ok: true; bibMatch: boolean } | { ok: false; error: string }> {
  const d = await db();
  const [r] = await d.query<{ bib_number: string | null; athlete_id: string | null; athlete_name_key: string }>(`select bib_number, athlete_id, athlete_name_key from race_results where id = $1`, [resultId]);
  if (!r) return { ok: false, error: "Resultado não encontrado." };
  if (r.athlete_id && r.athlete_id !== athleteId) return { ok: false, error: "Este resultado já está vinculado a outra identidade. Se for seu, fale com o suporte." };
  const [taken] = await d.query(`select 1 from result_claims where result_id = $1 and athlete_id <> $2 and status = 'APPROVED'`, [resultId, athleteId]);
  if (taken) return { ok: false, error: "Este resultado já foi validado para outra pessoa." };
  const open = await d.query<{ n: number }>(`select count(*)::int n from result_claims where athlete_id = $1 and status = 'PENDING'`, [athleteId]);
  if ((open[0]?.n ?? 0) >= 20) return { ok: false, error: "Você já tem 20 pedidos em análise. Aguarde a revisão." };
  if (documentId) {
    const [doc] = await d.query(`select 1 from athlete_documents where id = $1 and athlete_id = $2 and deleted_at is null`, [documentId, athleteId]);
    if (!doc) return { ok: false, error: "Comprovante inválido." };
  }
  const bibNorm = bib.replace(/\D/g, "").replace(/^0+/, "");
  const bibMatch = !!r.bib_number && bibNorm.length > 0 && r.bib_number.replace(/^0+/, "") === bibNorm;
  const [ath] = await d.query<{ name_key: string }>(`select name_key from athletes where id = $1`, [athleteId]);
  const [sim] = await d.query<{ s: number }>(`select similarity($1, $2) s`, [ath?.name_key ?? "", r.athlete_name_key]);
  const evidence = { bibInformed: bibNorm ? `***${bibNorm.slice(-2)}` : null, bibMatch, nameSimilarity: Number(sim?.s ?? 0), documentId, note: note.slice(0, 500) || null, submittedAt: new Date().toISOString() };
  await d.query(
    `insert into result_claims (athlete_id, result_id, status, evidence) values ($1,$2,'PENDING',$3)
     on conflict (athlete_id, result_id) do update set status = case when result_claims.status = 'APPROVED' then 'APPROVED' else 'PENDING' end, evidence = excluded.evidence`,
    [athleteId, resultId, JSON.stringify(evidence)]);
  await d.query(`insert into audit_logs (actor_type, action, entity_type, entity_id, after) values ('user','claim.submit','race_result',$1,$2)`, [resultId, JSON.stringify({ athleteId, bibMatch })]);
  return { ok: true, bibMatch };
}

export async function withdrawClaim(athleteId: string, resultId: string) {
  await (await db()).query(`delete from result_claims where athlete_id = $1 and result_id = $2 and status <> 'APPROVED'`, [athleteId, resultId]);
}

export interface MyClaim { resultId: string; status: string; name: string; event: string; year: number; date: string | null; distance: string; timeMs: number | null; bibMatch: boolean | null }

export async function myClaims(athleteId: string): Promise<MyClaim[]> {
  const rows = await (await db()).query<Record<string, unknown>>(
    `select c.result_id, c.status, c.evidence, r.normalized_athlete_name, ev.name event, ed.year, ed.event_date::text date, dist.label distance,
            coalesce(r.official_time_ms, r.gross_time_ms, r.net_time_ms, r.reported_time_ms) t
       from result_claims c join race_results r on r.id = c.result_id join race_editions ed on ed.id = r.edition_id join race_events ev on ev.id = ed.event_id
       join race_distances dist on dist.id = r.distance_id where c.athlete_id = $1 order by ed.event_date desc nulls last, c.created_at desc`, [athleteId]);
  return rows.map((r) => ({
    resultId: String(r.result_id), status: String(r.status), name: String(r.normalized_athlete_name), event: String(r.event), year: Number(r.year),
    date: (r.date as string) ?? null, distance: String(r.distance), timeMs: r.t == null ? null : Number(r.t),
    bibMatch: (r.evidence as { bibMatch?: boolean } | null)?.bibMatch ?? null,
  }));
}

/** Resultados VALIDADOS (claims aprovadas) no formato das regras de conquistas. */
export async function validatedResults(athleteId: string): Promise<ValidatedResult[]> {
  const rows = await (await db()).query<Record<string, unknown>>(
    `select r.id, coalesce(dist.declared_distance_mm, null) mm, r.official_time_ms, r.gross_time_ms, r.net_time_ms, r.reported_time_ms, r.finish_status,
            ev.name event, ed.event_date::text date
       from result_claims c join race_results r on r.id = c.result_id join race_distances dist on dist.id = r.distance_id
       join race_editions ed on ed.id = r.edition_id join race_events ev on ev.id = ed.event_id
      where c.athlete_id = $1 and c.status = 'APPROVED'`, [athleteId]);
  return rows.map((r) => {
    const basis = r.official_time_ms ? "official" : r.gross_time_ms ? "gross" : r.net_time_ms ? "net" : r.reported_time_ms ? "reported" : null;
    const t = r.official_time_ms ?? r.gross_time_ms ?? r.net_time_ms ?? r.reported_time_ms;
    return { resultId: String(r.id), distanceMm: r.mm == null ? null : Number(r.mm), timeMs: t == null ? null : Number(t), timeBasis: basis, eventName: String(r.event), eventDate: (r.date as string) ?? null, finished: r.finish_status === "FINISHED" };
  });
}

/** Revisão administrativa: aprovar vincula o resultado à identidade (reversível), rejeitar registra o motivo. */
export async function reviewClaim(adminProfileId: string, athleteId: string, resultId: string, decision: "APPROVED" | "REJECTED" | "EVIDENCE_REQUESTED", reason: string) {
  const d = await db();
  await d.transaction(async (tx) => {
    if (decision === "APPROVED") {
      const [other] = await tx.query(`select 1 from result_claims where result_id = $1 and athlete_id <> $2 and status = 'APPROVED'`, [resultId, athleteId]);
      if (other) throw new Error("Resultado já aprovado para outra identidade");
      await tx.query(`update race_results set athlete_id = $2, identity_verification_status = 'VALIDATED' where id = $1 and (athlete_id is null or athlete_id = $2)`, [resultId, athleteId]);
    }
    await tx.query(`update result_claims set status = $3, reviewed_by = $4, evidence = coalesce(evidence, '{}'::jsonb) || jsonb_build_object('review', $5::text) where athlete_id = $1 and result_id = $2`,
      [athleteId, resultId, decision, adminProfileId, reason]);
    await tx.query(`insert into audit_logs (actor_type, actor_id, action, entity_type, entity_id, after) values ('user',$1,$2,'race_result',$3,$4)`,
      [adminProfileId, `claim.${decision.toLowerCase()}`, resultId, JSON.stringify({ athleteId, reason })]);
  });
}

export type ClaimQueue = "conferir" | "comprovante" | "decididos";

/** Fila de pedidos "é meu" para o painel (com e-mail do dono só para o aviso; nunca exibido em massa). */
export async function claimQueue(queue: ClaimQueue = "conferir") {
  const where = queue === "conferir" ? "c.status = 'PENDING'" : queue === "comprovante" ? "c.status = 'EVIDENCE_REQUESTED'" : "c.status in ('APPROVED','REJECTED')";
  const order = queue === "decididos" ? "c.created_at desc" : "c.created_at";
  return (await db()).query<Record<string, unknown>>(
    `select c.athlete_id, c.result_id, c.status, c.evidence, c.created_at::text created_at, a.display_name claimant, i.registration_number,
            r.normalized_athlete_name result_name, r.bib_number, r.official_time_ms, r.gross_time_ms, r.net_time_ms, r.reported_time_ms,
            ev.name event, ed.year, dist.label distance
       from result_claims c join athletes a on a.id = c.athlete_id join athlete_identities i on i.athlete_id = a.id
       join race_results r on r.id = c.result_id join race_editions ed on ed.id = r.edition_id join race_events ev on ev.id = ed.event_id
       join race_distances dist on dist.id = r.distance_id where ${where} order by ${order} limit 100`);
}

/** Compatibilidade: pendentes (PENDING). */
export const pendingClaims = () => claimQueue("conferir");

/** E-mail da conta dona de um atleta (para avisos do painel). */
export async function ownerEmail(athleteId: string): Promise<string | null> {
  const [r] = await (await db()).query<{ email: string }>(`select email from profiles where athlete_id = $1`, [athleteId]);
  return r?.email ?? null;
}
