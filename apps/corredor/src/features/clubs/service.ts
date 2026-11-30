import "server-only";
import { z } from "zod";
import { teamKey } from "@trb/shared";
import { db } from "@/lib/server/db";
import { lookupCnpj, type CnpjStatus } from "@/lib/server/cnpj";
import { isValidCnpj, normalizeCnpj } from "@/lib/cnpj";
import type { Profile } from "@/lib/server/auth";

/** Assessorias, clubes e grupos de corrida: cadastro pelo responsável, revisão pela equipe, nível pelo CNPJ. */
export const KINDS = { ASSESSORIA: "assessoria", CLUBE: "clube de corrida", GRUPO: "grupo de corrida" } as const;
export const RANGES = ["1-20", "21-50", "51-150", "151-500", "500+"] as const;
export const UFS = ["AC","AL","AM","AP","BA","CE","DF","ES","GO","MA","MG","MS","MT","PA","PB","PE","PI","PR","RJ","RN","RO","RR","RS","SC","SE","SP","TO"] as const;

const opt = (max: number) => z.string().trim().max(max).optional().transform((v) => v || null);
export const clubSchema = z.object({
  name: z.string().trim().min(2, "Informe o nome da assessoria").max(120),
  kind: z.enum(["ASSESSORIA", "CLUBE", "GRUPO"]),
  instagram: z.string().trim().max(31).optional().transform((v) => (v ?? "").replace(/^@/, "") || null)
    .refine((v) => !v || /^[A-Za-z0-9._]{1,30}$/.test(v), "Instagram: só letras, números, ponto e _"),
  website: opt(200),
  membersRange: z.enum(RANGES).nullable().optional().transform((v) => v ?? null),
  trainingCities: z.array(z.string().trim().min(2).max(60)).max(10).default([]),
  contactName: z.string().trim().min(3, "Informe o nome do responsável").max(120),
  contactRole: opt(60),
  contactPhone: z.string().trim().max(20).optional().transform((v) => v || null)
    .refine((v) => !v || v.replace(/\D/g, "").length >= 10, "WhatsApp com DDD, por favor"),
  cep: z.string().optional().transform((v) => (v ?? "").replace(/\D/g, "") || null).refine((v) => !v || v.length === 8, "CEP com 8 números"),
  street: opt(120), number: opt(20), complement: opt(60), district: opt(80),
  city: z.string().trim().min(2, "Informe a cidade").max(80),
  uf: z.enum(UFS, { message: "Escolha o estado" }),
  cnpj: z.string().optional().transform((v) => normalizeCnpj(v ?? "") || null).refine((v) => !v || isValidCnpj(v), "CNPJ inválido (confira os números)"),
  terms: z.literal(true, { message: "É preciso aceitar os termos" }),
});
export type ClubInput = z.input<typeof clubSchema>;

const slugify = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "").slice(0, 60);
const levelFor = (status: string, cnpjStatus: CnpjStatus | null) => (status !== "APROVADA" ? "CADASTRADA" : cnpjStatus === "ATIVA" ? "CNPJ_VERIFICADO" : "APROVADA");

export async function myClub(profileId: string) {
  const [c] = await (await db()).query<Record<string, unknown>>(`select * from running_clubs where owner_profile_id = $1 order by created_at limit 1`, [profileId]);
  return c ?? null;
}

/** Cria ou atualiza o cadastro do responsável. Mudar o CNPJ reconsulta a Receita. Editar volta para análise se estava recusada. */
export async function saveClub(p: Profile, input: z.output<typeof clubSchema>) {
  const d = await db();
  const current = await myClub(p.id);
  let cnpjStatus: CnpjStatus | null = (current?.cnpj_status as CnpjStatus) ?? null;
  let cnpjData: unknown = current?.cnpj_data ?? null;
  const cnpjChanged = (current?.cnpj ?? null) !== input.cnpj;
  if (input.cnpj && cnpjChanged) {
    const r = await lookupCnpj(input.cnpj);
    if (r.ok) { cnpjStatus = r.status; cnpjData = r.data; }
  }
  if (!input.cnpj) { cnpjStatus = null; cnpjData = null; }
  const vals = [input.name, input.kind, input.instagram, input.website, input.membersRange, input.trainingCities, input.contactName, input.contactRole, p.email, input.contactPhone,
    input.cep, input.street, input.number, input.complement, input.district, input.city, input.uf, input.cnpj, cnpjStatus, cnpjData === null ? null : JSON.stringify(cnpjData)];
  try {
    if (!current) {
      const [c] = await d.query<{ id: string }>(
        `insert into running_clubs (owner_profile_id, slug, name, kind, instagram, website, members_range, training_cities, contact_name, contact_role, contact_email, contact_phone,
           cep, street, number, complement, district, city, uf, cnpj, cnpj_status, cnpj_data, cnpj_checked_at)
         values ($21, $22, $1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20, case when $23::boolean then now() else null end) returning id`,
        [...vals, p.id, `${slugify(input.name)}-${p.id.slice(0, 6)}`, !!input.cnpj]);
      return { ok: true as const, id: c!.id, created: true };
    }
    const status = current.status === "RECUSADA" ? "EM_ANALISE" : String(current.status);
    await d.query(
      `update running_clubs set name=$1, kind=$2, instagram=$3, website=$4, members_range=$5, training_cities=$6, contact_name=$7, contact_role=$8, contact_email=$9, contact_phone=$10,
         cep=$11, street=$12, number=$13, complement=$14, district=$15, city=$16, uf=$17, cnpj=$18, cnpj_status=$19, cnpj_data=$20,
         cnpj_checked_at = case when $23 then now() else cnpj_checked_at end, status=$21, level=$22 where id = $24`,
      [...vals, status, levelFor(status, cnpjStatus), cnpjChanged && !!input.cnpj, current.id]);
    return { ok: true as const, id: String(current.id), created: false };
  } catch (e) {
    if (String(e).includes("running_clubs_cnpj_key")) return { ok: false as const, error: "Este CNPJ já está cadastrado em outra assessoria. Fale com a gente se for engano.", field: "cnpj" };
    throw e;
  }
}

// ---------- Painel ----------
export type ClubFilter = { status?: string; level?: string; uf?: string; q?: string };
export async function listClubs(f: ClubFilter) {
  const where: string[] = []; const params: unknown[] = [];
  if (f.status) { params.push(f.status); where.push(`status = $${params.length}`); }
  if (f.level) { params.push(f.level); where.push(`level = $${params.length}`); }
  if (f.uf) { params.push(f.uf); where.push(`uf = $${params.length}`); }
  if (f.q) { params.push(`%${f.q.toLowerCase()}%`); where.push(`(lower(name) like $${params.length} or lower(coalesce(instagram,'')) like $${params.length} or lower(city) like $${params.length})`); }
  return (await db()).query<Record<string, unknown>>(
    `select id, name, kind, instagram, city, uf, status, level, cnpj, cnpj_status, members_range, created_at::text created_at,
            (select count(*)::int from running_club_aliases a where a.club_id = running_clubs.id) aliases
       from running_clubs ${where.length ? `where ${where.join(" and ")}` : ""} order by (status = 'EM_ANALISE') desc, created_at desc limit 200`, params);
}

export async function getClub(id: string) {
  const d = await db();
  const [c] = await d.query<Record<string, unknown>>(`select * from running_clubs where id = $1`, [id]);
  if (!c) return null;
  const aliases = await d.query<{ team_key: string }>(`select team_key from running_club_aliases where club_id = $1 order by team_key`, [id]);
  return { ...c, aliases: aliases.map((a) => a.team_key) } as Record<string, unknown> & { aliases: string[] };
}

export async function reviewClub(actor: string, id: string, decision: "APROVADA" | "RECUSADA" | "EM_ANALISE", note: string | null) {
  const d = await db();
  const [c] = await d.query<{ cnpj_status: CnpjStatus | null; status: string }>(`select cnpj_status, status from running_clubs where id = $1`, [id]);
  if (!c) throw new Error("Assessoria não encontrada");
  const level = levelFor(decision, c.cnpj_status);
  await d.query(`update running_clubs set status=$2, level=$3, review_note=$4, reviewed_by=$5, reviewed_at=now() where id=$1`, [id, decision, level, note, actor]);
  return { before: c, after: { status: decision, level, note } };
}

export async function recheckClubCnpj(id: string) {
  const d = await db();
  const [c] = await d.query<{ cnpj: string | null; status: string }>(`select cnpj, status from running_clubs where id = $1`, [id]);
  if (!c?.cnpj) throw new Error("Sem CNPJ para consultar");
  const r = await lookupCnpj(c.cnpj);
  if (!r.ok) throw new Error("CNPJ inválido");
  await d.query(`update running_clubs set cnpj_status=$2, cnpj_data=$3, cnpj_checked_at=now(), level=$4 where id=$1`, [id, r.status, r.data ? JSON.stringify(r.data) : null, levelFor(c.status, r.status)]);
  return r.status;
}

/** Liga um nome de equipe (como aparece nos resultados) à assessoria. */
export async function linkAlias(actor: string, clubId: string, teamName: string) {
  const key = teamKey(teamName);
  if (!key) throw new Error("Nome de equipe vazio");
  await (await db()).query(`insert into running_club_aliases (team_key, club_id, created_by) values ($1,$2,$3) on conflict (team_key) do update set club_id = excluded.club_id, created_by = excluded.created_by`, [key, clubId, actor]);
  return key;
}
export async function unlinkAlias(clubId: string, key: string) {
  await (await db()).query(`delete from running_club_aliases where club_id = $1 and team_key = $2`, [clubId, key]);
}

/** Selos para o ranking: team_key → assessoria aprovada. */
export async function approvedClubsByTeamKey(): Promise<Map<string, { name: string; level: string; instagram: string | null }>> {
  const rows = await (await db()).query<{ team_key: string; name: string; level: string; instagram: string | null }>(
    `select a.team_key, c.name, c.level, c.instagram from running_club_aliases a join running_clubs c on c.id = a.club_id where c.status = 'APROVADA'`);
  return new Map(rows.map((r) => [r.team_key, { name: r.name, level: r.level, instagram: r.instagram }]));
}
