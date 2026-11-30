import "server-only";
import { createHash, randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { db } from "./db";
import { hmac, safeEqual } from "./crypto";
import { putPrivate } from "./storage";

/**
 * Perfil de DEMONSTRAÇÃO (link público): cada visitante ganha um perfil próprio, com dados 100% simulados
 * (nome fictício, CPF inexistente, provas "Simulação · ..." fora do ranking). Sem cadastro e sem dados reais.
 * O cookie é assinado e carrega só o id do perfil; se a instância (banco efêmero) não tiver o perfil, ele é recriado.
 */
export const DEMO_ENABLED = process.env.NODE_ENV !== "production" || process.env.DEMO_PROFILE === "1";
export const DEMO_COOKIE = "np_demo";
export const DEMO_NAME = "Marina Duarte";

const uuidFrom = (s: string) => {
  const h = createHash("md5").update(s).digest("hex");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-4${h.slice(13, 16)}-a${h.slice(17, 20)}-${h.slice(20, 32)}`;
};

export const newDemoId = () => randomUUID();
export const demoToken = (profileId: string) => `${profileId}.${hmac(`demo:${profileId}`)}`;
export function parseDemoToken(t: string | undefined): string | null {
  if (!DEMO_ENABLED || !t) return null;
  const [id, sig] = t.split(".");
  if (!id || !sig || !/^[0-9a-f-]{36}$/.test(id)) return null;
  return safeEqual(sig, hmac(`demo:${id}`)) ? id : null;
}

// Provas fictícias (nome começa com "Simulação"), edições NÃO publicadas: nunca entram no ranking.
const RACES = [
  { slug: "simulacao-5k-aterro", name: "Simulação · 5K Aterro do Flamengo", city: "Rio de Janeiro", uf: "RJ", date: "2025-08-10", km: 5, std: "5K", time: [0, 24, 12], status: "APPROVED" },
  { slug: "simulacao-10k-santos", name: "Simulação · 10K Orla de Santos", city: "Santos", uf: "SP", date: "2025-05-18", km: 10, std: "10K", time: [0, 47, 35], status: "APPROVED" },
  { slug: "simulacao-meia-pampulha", name: "Simulação · Meia da Pampulha", city: "Belo Horizonte", uf: "MG", date: "2025-09-14", km: 21.0975, std: "HALF_MARATHON", time: [1, 52, 8], status: "APPROVED" },
  { slug: "simulacao-10k-eixo", name: "Simulação · 10K Eixo Monumental", city: "Brasília", uf: "DF", date: "2026-03-01", km: 10, std: "10K", time: [0, 46, 10], status: "APPROVED" },
  { slug: "simulacao-maratona-guaiba", name: "Simulação · Maratona do Guaíba", city: "Porto Alegre", uf: "RS", date: "2026-06-07", km: 42.195, std: "MARATHON", time: [3, 56, 41], status: "APPROVED" },
  { slug: "simulacao-5k-tambau", name: "Simulação · 5K Orla de Tambaú", city: "João Pessoa", uf: "PB", date: "2026-10-04", km: 5, std: "5K", time: [0, 23, 49], status: "PENDING" },
] as const;

async function ensureRaces(): Promise<Map<string, string>> {
  const d = await db();
  const ids = new Map<string, string>();
  for (const r of RACES) {
    const eventId = uuidFrom(`ev:${r.slug}`), editionId = uuidFrom(`ed:${r.slug}`), distId = uuidFrom(`di:${r.slug}`), resId = uuidFrom(`rs:${r.slug}`);
    const ms = ((r.time[0] * 60 + r.time[1]) * 60 + r.time[2]) * 1000;
    await d.query(`insert into race_events (id, slug, name, city, state) values ($1,$2,$3,$4,$5) on conflict do nothing`, [eventId, r.slug, r.name, r.city, r.uf]);
    await d.query(`insert into race_editions (id, event_id, year, event_date, city, state, status, published) values ($1,$2,$3,$4,$5,$6,'COMPLETED',false) on conflict do nothing`,
      [editionId, eventId, Number(r.date.slice(0, 4)), r.date, r.city, r.uf]);
    await d.query(`insert into race_distances (id, edition_id, source_key, label, declared_distance_mm, standard_distance) values ($1,$2,$3,$4,$5,$6) on conflict do nothing`,
      [distId, editionId, r.std, `${r.km} km`, Math.round(r.km * 1_000_000), r.std]);
    await d.query(
      `insert into race_results (id, edition_id, distance_id, source_id, natural_key, original_athlete_name, normalized_athlete_name, athlete_name_key, bib_number,
         competitive_sex, official_time_ms, finish_status, source_url, source_record_hash, content_hash, adapter_id, adapter_version, extracted_at)
       values ($1,$2,$3,'manual_upload','demo-'||$4,$5,$5,'marina duarte','1234','F',$6,'FINISHED','https://nossopace.vercel.app/simulacao','demo','demo','demo','1',now())
       on conflict do nothing`, [resId, editionId, distId, r.slug, DEMO_NAME, ms]);
    ids.set(r.slug, resId);
  }
  return ids;
}

/** Cria (se ainda não existir nesta instância) o perfil simulado completo: identidade emitida, foto, resultados e carimbos. */
export async function ensureDemoProfile(profileId: string): Promise<void> {
  const d = await db();
  const [exists] = await d.query<{ id: string }>(`select id from profiles where id = $1`, [profileId]);
  if (exists) return;
  const results = await ensureRaces();
  const athleteId = uuidFrom(`ath:${profileId}`);
  const short = profileId.slice(0, 8);
  await d.transaction(async (tx) => {
    await tx.query(`insert into athletes (id, display_name, name_key, sport_name, sex, birth_year, state, city, verification_status, indexable)
                    values ($1,$2,'marina duarte',$2,'F',1994,'RJ','Rio de Janeiro','PENDING',false)`, [athleteId, DEMO_NAME]);
    await tx.query(`insert into profiles (id, email, email_verified_at, full_name, athlete_id, onboarding_step, status)
                    values ($1,$2,now(),$3,$4,6,'ONBOARDING')`, [profileId, `demo-${short}@nossopace.invalid`, `${DEMO_NAME} (demonstração)`, athleteId]);
    await tx.query(`insert into private_identities (profile_id, cpf_hmac, cpf_last2, birth_date) values ($1,$2,'00','1994-05-21')`, [profileId, hmac(`demo-cpf:${profileId}`, "CPF_HMAC_SECRET")]);
    await tx.query(`insert into athlete_locations (athlete_id, cep_prefix, city, uf, region, ibge_code, source) values ($1,'22250','Rio de Janeiro','RJ','Sudeste',3304557,'manual')`, [athleteId]);
    await tx.query(`insert into athlete_sports_profiles (athlete_id, distances, experience_level, goals, club_name) values ($1,'{5K,10K,21K,42K}','INTERMEDIARIO','{BAIXAR_TEMPO,MARATONA,COMUNIDADE}','Assessoria Simulação')`, [athleteId]);
  });
  const { issueIdentity } = await import("@/features/onboarding/service");
  const [p] = await d.query<Parameters<typeof issueIdentity>[0]>(`select * from profiles where id = $1`, [profileId]);
  await issueIdentity(p!);
  await d.query(`update privacy_preferences set public_profile = true, show_photo = true where athlete_id = $1`, [athleteId]);
  try {
    const buf = await readFile(resolve(process.cwd(), "assets/demo/atleta-demo.jpg"));
    const { path } = await putPrivate(athleteId, buf, "jpg");
    await d.query(`insert into athlete_photos (athlete_id, storage_path, mime, width, height) values ($1,$2,'image/jpeg',440,540)`, [athleteId, path]);
  } catch { /* sem foto: a carteirinha usa o espaço vazio */ }
  for (const r of RACES) {
    await d.query(`insert into result_claims (athlete_id, result_id, status, evidence, reviewed_by) values ($1,$2,$3,'{"bib":"1234","simulacao":true}'::jsonb,$4) on conflict do nothing`,
      [athleteId, results.get(r.slug), r.status, r.status === "APPROVED" ? "simulacao" : null]);
  }
}
