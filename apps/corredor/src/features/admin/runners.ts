import "server-only";
import { db } from "@/lib/server/db";
import { randomToken } from "@/lib/server/crypto";
import { deletePrivate } from "@/lib/server/storage";

/** Corredores no painel: busca, ficha (sem CPF nem documentos), ações e exclusão LGPD. */
export type RunnerFilter = { q?: string; status?: string; uf?: string; founder?: string; page?: number };
export const PAGE = 50;
export const ACCOUNT: Record<string, ["ok" | "wait" | "bad" | "mute", string]> = {
  ACTIVE: ["ok", "carteirinha ativa"], ONBOARDING: ["wait", "cadastro pela metade"], SUSPENDED: ["bad", "suspensa"], DELETION_REQUESTED: ["bad", "pediu exclusão"],
};

export async function listRunners(f: RunnerFilter) {
  const where: string[] = []; const params: unknown[] = [];
  if (f.q) {
    params.push(`%${f.q.trim().toLowerCase()}%`);
    where.push(`(lower(coalesce(a.display_name, p.full_name, '')) like $${params.length} or lower(p.email) like $${params.length} or coalesce(i.registration_number,'') like $${params.length})`);
  }
  if (f.status) { params.push(f.status); where.push(`p.status = $${params.length}`); }
  if (f.uf) { params.push(f.uf); where.push(`l.uf = $${params.length}`); }
  if (f.founder === "1") where.push(`i.founder_number is not null`);
  const w = where.length ? `where ${where.join(" and ")}` : "";
  const d = await db();
  const [n] = await d.query<{ n: number }>(`select count(*)::int n from profiles p left join athletes a on a.id = p.athlete_id left join athlete_identities i on i.athlete_id = a.id left join athlete_locations l on l.athlete_id = a.id ${w}`, params);
  const rows = await d.query<Record<string, unknown>>(
    `select p.id, p.email, p.status, p.onboarding_step, p.created_at::text created_at, coalesce(a.display_name, p.full_name) name, l.city, l.uf,
            i.registration_number, i.founder_number, i.status identity_status,
            (select count(*)::int from result_claims c where c.athlete_id = a.id and c.status = 'APPROVED') races
       from profiles p left join athletes a on a.id = p.athlete_id left join athlete_identities i on i.athlete_id = a.id left join athlete_locations l on l.athlete_id = a.id
       ${w} order by p.created_at desc limit ${PAGE} offset ${PAGE * Math.max(0, (f.page ?? 1) - 1)}`, params);
  return { total: n!.n, rows };
}

export async function getRunner(profileId: string) {
  const d = await db();
  const [p] = await d.query<Record<string, unknown>>(
    `select p.id, p.email, p.status, p.onboarding_step, p.created_at::text created_at, p.full_name, p.athlete_id, p.acquisition, p.invite_code,
            a.display_name, a.sport_name, a.slug, l.city, l.uf, l.region,
            i.registration_number, i.founder_number, i.status identity_status, i.issued_at::text issued_at, i.token_revoked_at,
            pi.cpf_last2, extract(year from pi.birth_date)::int birth_year,
            pp.public_profile, pp.show_photo, pp.show_city, pp.indexable, pp.marketing_opt_in,
            sp.distances, sp.experience_level, sp.club_name,
            exists(select 1 from athlete_photos ph where ph.athlete_id = a.id and ph.is_current) has_photo,
            (select count(*)::int from athlete_documents dc where dc.athlete_id = a.id and dc.deleted_at is null) documents
       from profiles p left join athletes a on a.id = p.athlete_id left join athlete_identities i on i.athlete_id = a.id
       left join athlete_locations l on l.athlete_id = a.id left join private_identities pi on pi.profile_id = p.id
       left join privacy_preferences pp on pp.athlete_id = a.id left join athlete_sports_profiles sp on sp.athlete_id = a.id
      where p.id = $1`, [profileId]);
  if (!p) return null;
  const athleteId = p.athlete_id as string | null;
  const [claims, consents, activity, lgpd] = await Promise.all([
    athleteId ? d.query<Record<string, unknown>>(
      `select c.status, c.created_at::text created_at, ev.name event, ed.year, dist.label distance, r.official_time_ms, r.gross_time_ms, r.net_time_ms, r.reported_time_ms
         from result_claims c join race_results r on r.id = c.result_id join race_editions ed on ed.id = r.edition_id join race_events ev on ev.id = ed.event_id
         join race_distances dist on dist.id = r.distance_id where c.athlete_id = $1 order by c.created_at desc limit 50`, [athleteId]) : Promise.resolve([]),
    d.query<Record<string, unknown>>(`select kind, version, granted, created_at::text created_at from consent_records where profile_id = $1 order by created_at desc limit 20`, [profileId]),
    d.query<Record<string, unknown>>(
      `select actor_id, action, entity_type, created_at::text created_at from audit_logs
        where entity_id in ($1, coalesce($2, '-')) or actor_id = $1 order by created_at desc limit 30`, [profileId, athleteId]),
    d.query<Record<string, unknown>>(`select id, request_type, status, created_at::text created_at from privacy_requests where subject_reference = $1 order by created_at desc`, [`profile:${profileId}`]),
  ]);
  return { ...p, claims, consents, activity, lgpd } as Record<string, unknown> & { claims: Record<string, unknown>[]; consents: Record<string, unknown>[]; activity: Record<string, unknown>[]; lgpd: Record<string, unknown>[] };
}

/** Suspende ou reativa a carteirinha (a verificação pública passa a dizer "não encontrada"). */
export async function setIdentityStatus(profileId: string, status: "ACTIVE" | "SUSPENDED") {
  const d = await db();
  const [p] = await d.query<{ athlete_id: string | null; status: string }>(`select athlete_id, status from profiles where id = $1`, [profileId]);
  if (!p?.athlete_id) throw new Error("Esta conta ainda não tem carteirinha.");
  const [before] = await d.query<{ status: string }>(`select status from athlete_identities where athlete_id = $1`, [p.athlete_id]);
  await d.transaction(async (tx) => {
    await tx.query(`update athlete_identities set status = $2 where athlete_id = $1`, [p.athlete_id, status]);
    await tx.query(`update profiles set status = $2 where id = $1 and status in ('ACTIVE','SUSPENDED')`, [profileId, status === "ACTIVE" ? "ACTIVE" : "SUSPENDED"]);
    if (status === "SUSPENDED") await tx.query(`update auth_sessions set revoked_at = now() where profile_id = $1 and revoked_at is null`, [profileId]);
  });
  return { before: before ?? null, after: { status } };
}

export async function rotateIdentityToken(profileId: string) {
  const d = await db();
  const [p] = await d.query<{ athlete_id: string | null }>(`select athlete_id from profiles where id = $1`, [profileId]);
  if (!p?.athlete_id) throw new Error("Esta conta ainda não tem carteirinha.");
  await d.query(`update athlete_identities set verification_token = $2, token_revoked_at = now() where athlete_id = $1`, [p.athlete_id, randomToken(24)]);
}

export async function renameRunner(profileId: string, name: string) {
  const clean = name.trim().replace(/\s+/g, " ");
  if (clean.length < 3 || clean.length > 60) throw new Error("Nome entre 3 e 60 letras.");
  const d = await db();
  const [p] = await d.query<{ athlete_id: string | null; display_name: string | null }>(`select p.athlete_id, a.display_name from profiles p left join athletes a on a.id = p.athlete_id where p.id = $1`, [profileId]);
  if (!p?.athlete_id) throw new Error("Esta conta ainda não tem carteirinha.");
  await d.query(`update athletes set display_name = $2 where id = $1`, [p.athlete_id, clean]);
  return { before: { name: p.display_name }, after: { name: clean } };
}

/**
 * EXCLUSÃO (LGPD): apaga os dados pessoais e desfaz vínculos. O resultado oficial da corrida continua
 * existindo (publicado pela organização), mas sem ligação com a pessoa. Irreversível.
 */
export async function anonymizeAccount(profileId: string) {
  const d = await db();
  const [p] = await d.query<{ athlete_id: string | null; email: string }>(`select athlete_id, email from profiles where id = $1`, [profileId]);
  if (!p) throw new Error("Conta não encontrada");
  const a = p.athlete_id;
  const files: string[] = [];
  await d.transaction(async (tx) => {
    if (a) {
      for (const r of await tx.query<{ storage_path: string }>(`select storage_path from athlete_photos where athlete_id = $1 union all select storage_path from athlete_documents where athlete_id = $1`, [a])) files.push(r.storage_path);
      await tx.query(`update race_results set athlete_id = null, identity_verification_status = 'PENDING' where athlete_id = $1`, [a]);
      for (const t of ["result_claims", "athlete_photos", "athlete_documents", "document_folders", "athlete_locations", "athlete_sports_profiles", "privacy_preferences"]) {
        await tx.query(`delete from ${t} where athlete_id = $1`, [a]);
      }
      await tx.query(`update athlete_identities set status = 'REVOKED', token_revoked_at = now(), verification_token = $2 where athlete_id = $1`, [a, `revogado-${randomToken(12)}`]);
      await tx.query(`update athletes set display_name = 'Corredor removido', name_key = 'removido', sport_name = null, city = null, state = null, slug = null, birth_year = null, sex = null, indexable = false where id = $1`, [a]);
    }
    await tx.query(`delete from running_clubs where owner_profile_id = $1`, [profileId]);
    await tx.query(`delete from private_identities where profile_id = $1`, [profileId]);
    await tx.query(`delete from auth_sessions where profile_id = $1`, [profileId]);
    await tx.query(`delete from auth_otp_codes where lower(email) = lower($1)`, [p.email]);
    await tx.query(`update profiles set email = $2, full_name = null, acquisition = '{}'::jsonb, invited_by_code = null, status = 'SUSPENDED' where id = $1`, [profileId, `excluido-${profileId.slice(0, 8)}@anonimo.invalid`]);
  });
  for (const f of files) await deletePrivate(f);
  return { files: files.length };
}

// ---------- LGPD ----------
export const LGPD_TYPES = { removal: "apagar a conta", access: "ver meus dados", correction: "corrigir dados", portability: "levar meus dados", opposition: "parar de usar meus dados" } as const;
export const LGPD_STATUS = { OPEN: "novo", IN_REVIEW: "em andamento", DONE: "concluído", REJECTED: "recusado" } as const;
export const LGPD_DAYS = 15;

export async function listPrivacyRequests(done = false) {
  return (await db()).query<Record<string, unknown>>(
    `select r.id, r.request_type, r.status, r.subject_reference, r.description, r.resolution, r.created_at::text created_at, r.resolved_at::text resolved_at,
            p.id profile_id, coalesce(a.display_name, p.full_name) name, p.email
       from privacy_requests r
       left join profiles p on r.subject_reference = 'profile:' || p.id::text
       left join athletes a on a.id = p.athlete_id
      where r.status ${done ? "in ('DONE','REJECTED')" : "in ('OPEN','IN_REVIEW')"}
      order by r.created_at ${done ? "desc" : "asc"} limit 200`);
}

export async function setPrivacyRequest(id: string, status: keyof typeof LGPD_STATUS, resolution: string | null) {
  const d = await db();
  const [before] = await d.query<Record<string, unknown>>(`select status, resolution, request_type, subject_reference from privacy_requests where id = $1`, [id]);
  if (!before) throw new Error("Pedido não encontrado");
  await d.query(`update privacy_requests set status = $2, resolution = coalesce($3, resolution), resolved_at = case when $2 in ('DONE','REJECTED') then now() else null end where id = $1`, [id, status, resolution]);
  return { before, after: { status, resolution } };
}
