import "server-only";
import { buildRankings } from "@trb/ranking-engine";
import { db } from "@/lib/server/db";
import { ROLES } from "./roles";

/** Qualidade dos dados, foto oficial do ranking, equipe e registro de atividades. */

export const CONFLICT: Record<string, string> = {
  SOURCE_CHANGED: "a fonte mudou o resultado", CROSS_SOURCE_DIVERGENCE: "fontes diferentes não batem", DUPLICATE_BIB: "número de peito repetido",
  DUPLICATE_RECORD: "resultado repetido", RANK_INCONSISTENT: "posição não bate com o tempo",
};
export const ISSUE_STATUS = { OPEN: "aberto", ACKNOWLEDGED: "ciente", RESOLVED: "resolvido", FALSE_POSITIVE: "alarme falso" } as const;

export async function listConflicts(open = true) {
  return (await db()).query<Record<string, unknown>>(
    `select c.id, c.conflict_type, c.details, c.status, c.resolution, c.created_at::text created_at,
            r.normalized_athlete_name a_name, r.bib_number a_bib, coalesce(r.official_time_ms, r.gross_time_ms, r.net_time_ms, r.reported_time_ms) a_time, r.source_id a_source,
            o.normalized_athlete_name b_name, o.bib_number b_bib, coalesce(o.official_time_ms, o.gross_time_ms, o.net_time_ms, o.reported_time_ms) b_time, o.source_id b_source,
            ev.name event, ed.year, ed.id edition_id
       from result_conflicts c left join race_results r on r.id = c.result_id left join race_results o on o.id = c.other_result_id
       left join race_editions ed on ed.id = coalesce(r.edition_id, o.edition_id) left join race_events ev on ev.id = ed.event_id
      where c.status ${open ? "= 'OPEN'" : "<> 'OPEN'"} order by c.created_at ${open ? "asc" : "desc"} limit 200`);
}

export async function listIssues(status = "OPEN") {
  const d = await db();
  const groups = await d.query<{ rule_code: string; severity: string; n: number }>(
    `select rule_code, severity, count(*)::int n from quality_issues where status = $1 group by 1, 2 order by n desc`, [status]);
  const items = await d.query<Record<string, unknown>>(
    `select q.id, q.rule_code, q.severity, q.message, q.status, q.created_at::text created_at, r.normalized_athlete_name name, ev.name event, ed.year, ed.id edition_id
       from quality_issues q left join race_results r on r.id = q.result_id left join race_editions ed on ed.id = coalesce(q.edition_id, r.edition_id)
       left join race_events ev on ev.id = ed.event_id where q.status = $1
      order by case q.severity when 'BLOCKER' then 0 when 'ERROR' then 1 when 'WARNING' then 2 else 3 end, q.created_at desc limit 200`, [status]);
  return { groups, items };
}

export async function setConflict(id: string, status: "RESOLVED" | "IGNORED", resolution: string) {
  const d = await db();
  const [before] = await d.query<Record<string, unknown>>(`select status, resolution from result_conflicts where id = $1`, [id]);
  if (!before) throw new Error("Conflito não encontrado");
  await d.query(`update result_conflicts set status = $2, resolution = $3, resolved_at = now() where id = $1`, [id, status, resolution]);
  return { before, after: { status, resolution } };
}

export async function setIssues(ids: string[], status: keyof typeof ISSUE_STATUS) {
  if (!ids.length) return { count: 0 };
  await (await db()).query(`update quality_issues set status = $2 where id = any($1::uuid[])`, [ids, status]);
  return { count: ids.length, status };
}

// ---------- Foto oficial do ranking (snapshots) ----------
export async function latestSnapshots() {
  return (await db()).query<Record<string, unknown>>(
    `select distinct on (s.rule_id) s.id, s.rule_id, s.rule_version, s.generated_at::text generated_at, s.output_hash, s.results_considered, s.results_eligible,
            s.exclusions_count, s.published, cardinality(s.editions_used) editions,
            (select p.results_eligible from ranking_snapshots p where p.rule_id = s.rule_id and p.published and p.id <> s.id order by p.generated_at desc limit 1) prev_eligible,
            (select p.output_hash from ranking_snapshots p where p.rule_id = s.rule_id and p.published order by p.generated_at desc limit 1) published_hash
       from ranking_snapshots s order by s.rule_id, s.generated_at desc`);
}

/** Recalcula com as corridas PUBLICADAS e grava a foto (ainda não oficial). */
export const recalcRankings = async () => buildRankings(await db(), { publish: false, onlyPublished: true });

export async function publishSnapshots(ids: string[]) {
  if (!ids.length) return { count: 0 };
  await (await db()).query(`update ranking_snapshots set published = true where id = any($1::uuid[])`, [ids]);
  return { count: ids.length };
}

// ---------- Equipe ----------
export async function listStaff() {
  const owners = (process.env.ADMIN_EMAILS ?? "").split(",").map((e) => e.trim().toLowerCase()).filter(Boolean);
  const rows = await (await db()).query<{ email: string; role: string; active: boolean; invited_by: string | null; created_at: string; last_seen: string | null }>(
    `select m.email, m.role, m.active, m.invited_by, m.created_at::text created_at,
            (select max(a.created_at)::text from audit_logs a where a.actor_id = m.email) last_seen
       from staff_members m order by m.active desc, m.created_at`);
  return { owners, members: rows };
}

export async function upsertStaff(email: string, role: string, by: string, actorRole: string) {
  const e = email.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e)) throw new Error("E-mail inválido");
  if (!(ROLES as readonly string[]).includes(role)) throw new Error("Papel inválido");
  if (role === "owner" && actorRole !== "owner") throw new Error("Só o dono pode criar outro dono.");
  const d = await db();
  const [before] = await d.query<Record<string, unknown>>(`select role, active from staff_members where email = $1`, [e]);
  if (before?.role === "owner" && actorRole !== "owner") throw new Error("Só o dono mexe em outro dono.");
  await d.query(`insert into staff_members (email, role, invited_by) values ($1,$2,$3) on conflict (email) do update set role = excluded.role, active = true`, [e, role, by]);
  return { before: before ?? null, after: { role, active: true } };
}

export async function deactivateStaff(email: string, actorRole: string) {
  const d = await db();
  const [m] = await d.query<{ role: string }>(`select role from staff_members where email = $1`, [email]);
  if (!m) throw new Error("Pessoa não encontrada");
  if (m.role === "owner" && actorRole !== "owner") throw new Error("Só o dono mexe em outro dono.");
  await d.query(`update staff_members set active = false where email = $1`, [email]);
  await d.query(`update auth_sessions set revoked_at = now() where revoked_at is null and profile_id in (select id from profiles where lower(email) = $1)`, [email]);
  return { before: { role: m.role, active: true }, after: { active: false } };
}

// ---------- Atividades ----------
export const ACTION_LABEL: Record<string, string> = {
  "admin.view": "abriu o painel", "claim.approved": "aprovou pedido “é meu”", "claim.rejected": "recusou pedido “é meu”", "claim.evidence_requested": "pediu comprovante",
  "claim.submit": "fez pedido “é meu”", "identity.issue": "gerou carteirinha", "identity.suspend": "suspendeu carteirinha", "identity.reactivate": "reativou carteirinha",
  "identity.token_rotate": "trocou o QR", "identity.rename": "corrigiu nome", "lgpd.in_review": "começou pedido LGPD", "lgpd.done": "concluiu pedido LGPD",
  "lgpd.rejected": "recusou pedido LGPD", "lgpd.anonymize": "apagou uma conta (LGPD)", "club.aprovada": "aprovou assessoria", "club.recusada": "pediu ajuste à assessoria",
  "club.em_analise": "voltou assessoria para análise", "club.approve": "aprovou assessoria", "club.cnpj_recheck": "reconsultou CNPJ", "club.alias_link": "ligou nome de equipe",
  "club.alias_unlink": "desligou nome de equipe", "lead.update": "atualizou empresa", "edition.create": "criou corrida", "edition.update": "editou corrida",
  "edition.distance_add": "adicionou distância", "edition.publish": "publicou corrida no ranking", "edition.unpublish": "tirou corrida do ranking", "guide.update": "editou o guia",
  "source.policy": "mudou política de fonte", "import.run": "importou resultados", "quality.conflict": "decidiu conflito", "quality.issues": "marcou problemas de qualidade",
  "ranking.recalc": "recalculou o ranking", "ranking.publish": "publicou foto do ranking", "staff.upsert": "mudou a equipe", "featured.create": "cadastrou prova em destaque", "featured.update": "editou prova em destaque", "featured.publicada": "publicou prova em destaque", "featured.rascunho": "tirou prova do ar", "featured.arquivada": "arquivou prova em destaque", "featured.ai_read": "leu provas com IA", "mark.approve": "aprovou marca informada", "mark.reject": "recusou marca informada", "staff.deactivate": "desativou pessoa da equipe",
};

export async function listActivity(f: { who?: string; what?: string; from?: string; page?: number }) {
  const where: string[] = []; const params: unknown[] = [];
  if (f.who) { params.push(`%${f.who.toLowerCase()}%`); where.push(`lower(coalesce(actor_id,'')) like $${params.length}`); }
  if (f.what) { params.push(`${f.what}%`); where.push(`action like $${params.length}`); }
  if (f.from && /^\d{4}-\d{2}-\d{2}$/.test(f.from)) { params.push(f.from); where.push(`created_at >= $${params.length}::date`); }
  return (await db()).query<Record<string, unknown>>(
    `select id, actor_type, actor_id, action, entity_type, entity_id, created_at::text created_at from audit_logs
      ${where.length ? `where ${where.join(" and ")}` : ""} order by created_at desc limit 100 offset ${100 * Math.max(0, (f.page ?? 1) - 1)}`, params);
}
