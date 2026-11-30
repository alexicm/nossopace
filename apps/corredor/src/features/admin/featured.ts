import "server-only";
import { z } from "zod";
import { db } from "@/lib/server/db";
import { OPENAI_MODEL, structuredCompletion } from "@/lib/server/openai";

/** Provas do ano e do mês: cadastro manual ou por IA (texto + imagens), com alcance Brasil/região/estado/cidade. */
export const SCOPE = { NACIONAL: "Brasil todo", REGIONAL: "uma região", ESTADUAL: "um estado", MUNICIPAL: "uma cidade" } as const;
export const REGIONS = ["Norte", "Nordeste", "Centro-Oeste", "Sudeste", "Sul"] as const;
export const UFS = ["AC","AL","AM","AP","BA","CE","DF","ES","GO","MA","MG","MS","MT","PA","PB","PE","PI","PR","RJ","RN","RO","RR","RS","SC","SE","SP","TO"] as const;
export const MONTHS = ["janeiro","fevereiro","março","abril","maio","junho","julho","agosto","setembro","outubro","novembro","dezembro"] as const;
export const DISTANCES = ["5K", "10K", "15K", "21K", "42K", "ULTRA", "KIDS", "OUTRA"] as const;

const opt = (max: number) => z.string().trim().max(max).optional().nullable().transform((v) => v || null);
export const featuredSchema = z.object({
  title: z.string().trim().min(3, "Nome da prova").max(140),
  highlight: z.enum(["ANO", "MES"]),
  year: z.coerce.number().int().min(2000).max(2100),
  month: z.coerce.number().int().min(1).max(12).nullable().optional().transform((v) => v ?? null),
  scope: z.enum(["NACIONAL", "REGIONAL", "ESTADUAL", "MUNICIPAL"]),
  region: z.enum(REGIONS).nullable().optional().transform((v) => v ?? null),
  uf: z.enum(UFS).nullable().optional().transform((v) => v ?? null),
  city: opt(80),
  eventDate: z.string().nullable().optional().transform((v) => v || null).refine((v) => !v || /^\d{4}-\d{2}-\d{2}$/.test(v), "Data inválida"),
  distances: z.array(z.enum(DISTANCES)).max(8).default([]),
  organizer: opt(120), registrationUrl: opt(300), website: opt(300), description: opt(1200),
  status: z.enum(["RASCUNHO", "PUBLICADA", "ARQUIVADA"]).default("RASCUNHO"),
}).superRefine((v, ctx) => {
  if (v.highlight === "MES" && !v.month) ctx.addIssue({ code: "custom", path: ["month"], message: "Escolha o mês" });
  if (v.scope === "REGIONAL" && !v.region) ctx.addIssue({ code: "custom", path: ["region"], message: "Escolha a região" });
  if ((v.scope === "ESTADUAL" || v.scope === "MUNICIPAL") && !v.uf) ctx.addIssue({ code: "custom", path: ["uf"], message: "Escolha o estado" });
  if (v.scope === "MUNICIPAL" && !v.city) ctx.addIssue({ code: "custom", path: ["city"], message: "Informe a cidade" });
});
export type FeaturedInput = z.input<typeof featuredSchema>;

export async function listFeatured(f: { highlight?: string; year: number; month?: number | null; status?: string }) {
  const where = ["year = $1"]; const params: unknown[] = [f.year];
  if (f.highlight) { params.push(f.highlight); where.push(`highlight = $${params.length}`); }
  if (f.month) { params.push(f.month); where.push(`month = $${params.length}`); }
  if (f.status) { params.push(f.status); where.push(`status = $${params.length}`); } else where.push(`status <> 'ARQUIVADA'`);
  return (await db()).query<Record<string, unknown>>(
    `select *, event_date::text event_date_s from featured_races where ${where.join(" and ")} order by highlight, month nulls first, position, event_date nulls last, created_at`, params);
}

export async function saveFeatured(v: z.output<typeof featuredSchema>, actor: string, id?: string, source: "manual" | "ia" = "manual", intakeId: string | null = null) {
  const d = await db();
  const vals = [v.title, v.highlight, v.year, v.highlight === "MES" ? v.month : null, v.scope, v.scope === "REGIONAL" ? v.region : null,
    v.scope === "NACIONAL" || v.scope === "REGIONAL" ? null : v.uf, v.scope === "MUNICIPAL" ? v.city : null, v.eventDate, v.distances, v.organizer, v.registrationUrl, v.website, v.description, v.status];
  if (id) {
    const [before] = await d.query<Record<string, unknown>>(`select * from featured_races where id = $1`, [id]);
    if (!before) throw new Error("Prova não encontrada");
    await d.query(`update featured_races set title=$1, highlight=$2, year=$3, month=$4, scope=$5, region=$6, uf=$7, city=$8, event_date=$9, distances=$10, organizer=$11, registration_url=$12, website=$13, description=$14, status=$15 where id=$16`, [...vals, id]);
    return { id, before };
  }
  const [r] = await d.query<{ id: string }>(
    `insert into featured_races (title, highlight, year, month, scope, region, uf, city, event_date, distances, organizer, registration_url, website, description, status, source, intake_id, created_by)
     values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18) returning id`, [...vals, source, intakeId, actor]);
  return { id: r!.id, before: null };
}

export async function setFeaturedStatus(id: string, status: "RASCUNHO" | "PUBLICADA" | "ARQUIVADA") {
  await (await db()).query(`update featured_races set status = $2 where id = $1`, [id, status]);
}

// ---------- Leitura por IA ----------
const EXTRACT_SCHEMA = {
  type: "object", additionalProperties: false, required: ["races", "notes"],
  properties: {
    notes: { type: "string", description: "Observações curtas para a equipe (o que ficou incerto)." },
    races: {
      type: "array",
      items: {
        type: "object", additionalProperties: false,
        required: ["title", "event_date", "scope", "region", "uf", "city", "distances", "organizer", "registration_url", "website", "description", "suggested_highlight", "confidence"],
        properties: {
          title: { type: "string" },
          event_date: { type: ["string", "null"], description: "AAAA-MM-DD só se a data estiver escrita; senão null." },
          scope: { type: "string", enum: ["NACIONAL", "REGIONAL", "ESTADUAL", "MUNICIPAL"] },
          region: { type: ["string", "null"], enum: ["Norte", "Nordeste", "Centro-Oeste", "Sudeste", "Sul", null] },
          uf: { type: ["string", "null"], description: "Sigla do estado (2 letras) ou null." },
          city: { type: ["string", "null"] },
          distances: { type: "array", items: { type: "string", enum: [...DISTANCES] } },
          organizer: { type: ["string", "null"] },
          registration_url: { type: ["string", "null"] },
          website: { type: ["string", "null"] },
          description: { type: ["string", "null"], description: "Uma ou duas frases em português simples." },
          suggested_highlight: { type: "string", enum: ["ANO", "MES"] },
          confidence: { type: "number", description: "0 a 1: quão certo está dos dados." },
        },
      },
    },
  },
} as const;

export type ExtractedRace = { title: string; event_date: string | null; scope: keyof typeof SCOPE; region: string | null; uf: string | null; city: string | null; distances: string[]; organizer: string | null; registration_url: string | null; website: string | null; description: string | null; suggested_highlight: "ANO" | "MES"; confidence: number };

const SYSTEM = `Você organiza provas de corrida de rua do Brasil para o painel do Nosso Pace.
Leia o texto e as imagens (flyers, prints, PDFs convertidos) e devolva CADA prova encontrada.
Regras:
- Nunca invente: se a data, a cidade ou um link não estiverem escritos, devolva null.
- scope: NACIONAL se a prova/circuito acontece no Brasil todo (várias capitais/etapas nacionais); REGIONAL se só numa região; ESTADUAL se em várias cidades de um estado ou é "do estado"; MUNICIPAL se numa cidade.
- distances: use 5K, 10K, 15K, 21K (meia), 42K (maratona), ULTRA (acima de 42 km), KIDS, OUTRA.
- uf: sigla de 2 letras. Datas no formato AAAA-MM-DD (ano informado na tarefa se o texto não disser o ano).
- suggested_highlight: ANO para as grandes provas de referência do ano; MES para as provas de destaque de um mês.
- description: português simples, uma ou duas frases, sem exagero publicitário.`;

export async function extractRaces(input: { text: string; images: { mime: string; base64: string }[]; year: number; actor: string }) {
  const parts = [{ type: "text" as const, text: `Ano de referência: ${input.year}.\n\nMaterial enviado pela equipe:\n${input.text || "(sem texto, só imagens)"}` },
    ...input.images.map((i) => ({ type: "image_url" as const, image_url: { url: `data:${i.mime};base64,${i.base64}`, detail: "high" as const } }))];
  const d = await db();
  try {
    const r = await structuredCompletion<{ races: ExtractedRace[]; notes: string }>({ system: SYSTEM, user: parts, schemaName: "provas", schema: EXTRACT_SCHEMA });
    const [row] = await d.query<{ id: string }>(`insert into race_intakes (created_by, input_text, image_count, model, output, tokens_in, tokens_out, status) values ($1,$2,$3,$4,$5,$6,$7,'OK') returning id`,
      [input.actor, input.text.slice(0, 20000), input.images.length, r.model, JSON.stringify(r.data), r.tokensIn, r.tokensOut]);
    return { intakeId: row!.id, races: r.data.races, notes: r.data.notes, tokens: r.tokensIn + r.tokensOut };
  } catch (e) {
    await d.query(`insert into race_intakes (created_by, input_text, image_count, model, status, error) values ($1,$2,$3,$4,'ERRO',$5)`, [input.actor, input.text.slice(0, 20000), input.images.length, OPENAI_MODEL, String((e as Error).message).slice(0, 500)]);
    throw e;
  }
}
