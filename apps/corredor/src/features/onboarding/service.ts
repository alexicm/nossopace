import "server-only";
import { z } from "zod";
import { displayName, nameKey, slugify } from "@trb/shared";
import { db } from "@/lib/server/db";
import { hmac, randomToken } from "@/lib/server/crypto";
import { isValidCpf, normalizeCpf } from "@/lib/cpf";
import { lookupCep } from "@/lib/server/cep";
import { ufInfo } from "@/lib/territory";
import { POLICY_VERSIONS } from "@/config/brand";
import type { Profile } from "@/lib/server/auth";

/** Pastas criadas na emissão (arquivo esportivo privado). */
export const DEFAULT_FOLDERS = [
  ["identidade", "Minha identidade"],
  ["certificados", "Certificados"],
  ["inscricoes", "Inscrições"],
  ["resultados", "Resultados"],
  ["fotografias", "Fotografias"],
  ["outros", "Outros documentos"],
] as const;

export const accountSchema = z.object({
  fullName: z.string().trim().min(5, "Informe nome e sobrenome").max(120).refine((v) => v.split(/\s+/).length >= 2, "Informe nome e sobrenome"),
  acceptTerms: z.literal(true, { message: "É preciso aceitar os termos" }),
  acceptPrivacy: z.literal(true, { message: "É preciso aceitar a política de privacidade" }),
  adult: z.literal(true, { message: "Nesta fase, o cadastro é para maiores de 18 anos" }),
  marketing: z.boolean().default(false),
});

export const identificationSchema = z.object({
  cpf: z.string().refine(isValidCpf, "CPF inválido (dígitos verificadores não conferem)"),
  birthDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Data inválida"),
  sportName: z.string().trim().max(40).optional().or(z.literal("")),
});

export const locationSchema = z.union([
  z.object({ mode: z.literal("cep"), cep: z.string().regex(/^\d{5}-?\d{3}$/, "CEP inválido") }),
  z.object({ mode: z.literal("manual"), uf: z.string().length(2), city: z.string().trim().min(2).max(80), ibge: z.coerce.number().int().optional() }),
]);

export const sportsSchema = z.object({
  distances: z.array(z.enum(["5K", "10K", "21K", "42K", "OUTRAS"])).max(5),
  experience: z.enum(["INICIANTE", "INTERMEDIARIO", "AVANCADO", "ELITE"]),
  goals: z.array(z.enum(["SAUDE", "PRIMEIRA_PROVA", "BAIXAR_TEMPO", "MARATONA", "COMUNIDADE", "COMPETIR"])).max(6),
  club: z.string().trim().max(80).optional().or(z.literal("")),
});

export function ageOn(birth: string, today = new Date()): number {
  const b = new Date(`${birth}T12:00:00Z`);
  let age = today.getUTCFullYear() - b.getUTCFullYear();
  const m = today.getUTCMonth() - b.getUTCMonth();
  if (m < 0 || (m === 0 && today.getUTCDate() < b.getUTCDate())) age--;
  return age;
}

async function advance(profileId: string, step: number) {
  await (await db()).query(`update profiles set onboarding_step = greatest(onboarding_step, $2) where id = $1`, [profileId, step]);
}

export async function saveAccount(p: Profile, input: z.infer<typeof accountSchema>) {
  const d = await db();
  await d.transaction(async (tx) => {
    await tx.query(`update profiles set full_name = $2 where id = $1`, [p.id, input.fullName.trim().replace(/\s+/g, " ")]);
    for (const [kind, version, granted] of [
      ["terms", POLICY_VERSIONS.terms, true],
      ["privacy", POLICY_VERSIONS.privacy, true],
      ["age_18", "v1", true],
      ["marketing", POLICY_VERSIONS.privacy, input.marketing],
    ] as const) {
      await tx.query(`insert into consent_records (profile_id, kind, version, granted) values ($1,$2,$3,$4)`, [p.id, kind, version, granted]);
    }
  });
  await advance(p.id, 2);
}

export async function saveIdentification(p: Profile, input: z.infer<typeof identificationSchema>): Promise<{ ok: true } | { ok: false; field: string; error: string }> {
  if (ageOn(input.birthDate) < 18) return { ok: false, field: "birthDate", error: "Nesta fase, o cadastro é para maiores de 18 anos." };
  if (ageOn(input.birthDate) > 110) return { ok: false, field: "birthDate", error: "Confira a data de nascimento." };
  const cpf = normalizeCpf(input.cpf);
  const cpfHmac = hmac(cpf, "CPF_HMAC_SECRET");
  const d = await db();
  const [dup] = await d.query<{ profile_id: string }>(`select profile_id from private_identities where cpf_hmac = $1`, [cpfHmac]);
  if (dup && dup.profile_id !== p.id) {
    return { ok: false, field: "cpf", error: "Este CPF já tem uma identidade. Entre com o e-mail usado no cadastro ou fale com o suporte." };
  }
  const name = p.full_name ?? "";
  const shown = displayName(input.sportName || name);
  try {
    await d.transaction(async (tx) => {
      await tx.query(
        `insert into private_identities (profile_id, cpf_hmac, cpf_last2, birth_date) values ($1,$2,$3,$4)
         on conflict (profile_id) do update set cpf_hmac = excluded.cpf_hmac, cpf_last2 = excluded.cpf_last2, birth_date = excluded.birth_date`,
        [p.id, cpfHmac, cpf.slice(-2), input.birthDate]);
      if (!p.athlete_id) {
        // Athlete ID novo, NÃO indexável até o atleta autorizar (dados de cadastro não são públicos por padrão).
        const [a] = await tx.query<{ id: string }>(
          `insert into athletes (display_name, name_key, sport_name, birth_year, verification_status, indexable) values ($1,$2,$3,$4,'PENDING', false) returning id`,
          [shown, nameKey(name), input.sportName || null, Number(input.birthDate.slice(0, 4))]);
        await tx.query(`update profiles set athlete_id = $2 where id = $1`, [p.id, a!.id]);
      } else {
        await tx.query(`update athletes set display_name = $2, sport_name = $3 where id = $1`, [p.athlete_id, shown, input.sportName || null]);
      }
    });
  } catch (e) {
    // Corrida entre duas contas com o mesmo CPF: a constraint unique resolve.
    if (String(e).includes("cpf_hmac")) return { ok: false, field: "cpf", error: "Este CPF já tem uma identidade." };
    throw e;
  }
  await advance(p.id, 3);
  return { ok: true };
}

export async function saveLocation(p: Profile, input: z.infer<typeof locationSchema>): Promise<{ ok: true; city: string; uf: string } | { ok: false; error: string }> {
  if (!p.athlete_id) return { ok: false, error: "Conclua a identificação primeiro." };
  let row: { city: string; uf: string; region: string; ibge: number | null; cepPrefix: string | null; source: "viacep" | "manual" };
  if (input.mode === "cep") {
    const r = await lookupCep(input.cep);
    if (!r.ok) return { ok: false, error: r.error === "UNAVAILABLE" ? "Não conseguimos consultar o CEP agora. Escolha a cidade manualmente." : "CEP não encontrado. Confira ou escolha a cidade manualmente." };
    row = r.territory;
  } else {
    const uf = ufInfo(input.uf);
    if (!uf) return { ok: false, error: "UF inválida" };
    row = { city: input.city, uf: uf.uf, region: uf.regiao, ibge: input.ibge ?? null, cepPrefix: null, source: "manual" };
  }
  const d = await db();
  await d.query(
    `insert into athlete_locations (athlete_id, cep_prefix, city, uf, region, ibge_code, source) values ($1,$2,$3,$4,$5,$6,$7)
     on conflict (athlete_id) do update set cep_prefix=excluded.cep_prefix, city=excluded.city, uf=excluded.uf, region=excluded.region, ibge_code=excluded.ibge_code, source=excluded.source, updated_at=now()`,
    [p.athlete_id, row.cepPrefix, row.city, row.uf, row.region, row.ibge, row.source]);
  await d.query(`update athletes set city = $2, state = $3 where id = $1`, [p.athlete_id, row.city, row.uf]);
  await advance(p.id, 4);
  return { ok: true, city: row.city, uf: row.uf };
}

export async function saveSports(p: Profile, input: z.infer<typeof sportsSchema>) {
  if (!p.athlete_id) throw new Error("sem atleta");
  await (await db()).query(
    `insert into athlete_sports_profiles (athlete_id, distances, experience_level, goals, club_name) values ($1,$2,$3,$4,$5)
     on conflict (athlete_id) do update set distances=excluded.distances, experience_level=excluded.experience_level, goals=excluded.goals, club_name=excluded.club_name, updated_at=now()`,
    [p.athlete_id, input.distances, input.experience, input.goals, input.club || null]);
  await advance(p.id, 6);
}

export interface IssuedIdentity {
  athleteId: string;
  name: string;
  city: string | null;
  uf: string | null;
  registrationNumber: string;
  founderNumber: number | null;
  verificationToken: string;
  issuedAt: string;
  entryYear: number;
  hasPhoto: boolean;
  slug: string;
}

/** Emissão: idempotente e atômica (registro único, vaga de fundador por ordem de conclusão). */
export async function issueIdentity(p: Profile): Promise<IssuedIdentity> {
  if (!p.athlete_id) throw new Error("Cadastro incompleto");
  const d = await db();
  return d.transaction(async (tx) => {
    const [loc] = await tx.query<{ city: string }>(`select city from athlete_locations where athlete_id = $1`, [p.athlete_id]);
    if (!loc) throw new Error("Informe de onde você corre");
    const [idn] = await tx.query<Record<string, unknown>>(`select * from public.issue_athlete_identity($1, $2)`, [p.athlete_id, randomToken(24)]);
    for (const [i, [slug, name]] of DEFAULT_FOLDERS.entries()) {
      await tx.query(`insert into document_folders (athlete_id, slug, name, position) values ($1,$2,$3,$4) on conflict do nothing`, [p.athlete_id, slug, name, i]);
    }
    await tx.query(`insert into privacy_preferences (athlete_id) values ($1) on conflict do nothing`, [p.athlete_id]);
    const [ath] = await tx.query<{ display_name: string; city: string | null; state: string | null; slug: string | null }>(`select display_name, city, state, slug from athletes where id = $1`, [p.athlete_id]);
    let slug = ath!.slug;
    if (!slug) {
      slug = `${slugify(ath!.display_name)}-${String(idn!.registration_number).replace(/\D/g, "").slice(2, 8)}`;
      await tx.query(`update athletes set slug = $2 where id = $1`, [p.athlete_id, slug]);
    }
    await tx.query(`update profiles set status = 'ACTIVE', onboarding_step = 7 where id = $1`, [p.id]);
    await tx.query(`insert into audit_logs (actor_type, actor_id, action, entity_type, entity_id) values ('user',$1,'identity.issue','athlete_identity',$2)`, [p.id, p.athlete_id]);
    const [ph] = await tx.query<{ n: number }>(`select count(*)::int n from athlete_photos where athlete_id = $1 and is_current`, [p.athlete_id]);
    return {
      athleteId: p.athlete_id!,
      name: ath!.display_name,
      city: ath!.city,
      uf: ath!.state,
      registrationNumber: String(idn!.registration_number),
      founderNumber: (idn!.founder_number as number) ?? null,
      verificationToken: String(idn!.verification_token),
      issuedAt: String(idn!.issued_at),
      entryYear: Number(idn!.entry_year),
      hasPhoto: (ph?.n ?? 0) > 0,
      slug,
    };
  });
}

export async function loadIdentity(athleteId: string): Promise<IssuedIdentity | null> {
  const d = await db();
  const [r] = await d.query<Record<string, unknown>>(
    `select a.id, a.display_name, a.slug, l.city, l.uf, i.registration_number, i.founder_number, i.verification_token, i.issued_at::text issued_at, i.entry_year,
            exists(select 1 from athlete_photos ph where ph.athlete_id = a.id and ph.is_current) has_photo
       from athletes a join athlete_identities i on i.athlete_id = a.id left join athlete_locations l on l.athlete_id = a.id where a.id = $1`, [athleteId]);
  if (!r) return null;
  return {
    athleteId: String(r.id), name: String(r.display_name), city: (r.city as string) ?? null, uf: (r.uf as string) ?? null,
    registrationNumber: String(r.registration_number), founderNumber: (r.founder_number as number) ?? null,
    verificationToken: String(r.verification_token), issuedAt: String(r.issued_at), entryYear: Number(r.entry_year),
    hasPhoto: !!r.has_photo, slug: String(r.slug ?? ""),
  };
}

export async function foundersIssued(): Promise<{ issued: number; cap: number }> {
  const [r] = await (await db()).query<{ issued: number; cap: number }>(`select issued, cap from founder_counter where id = 1`);
  return r ?? { issued: 0, cap: 10000 };
}
