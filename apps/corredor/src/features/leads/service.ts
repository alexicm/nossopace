import "server-only";
import { z } from "zod";
import { db } from "@/lib/server/db";
import { isValidCnpj, normalizeCnpj } from "@/lib/cnpj";
import { lookupCnpj } from "@/lib/server/cnpj";

/** Empresas interessadas: dois caminhos (parceria com o Nosso Pace / apoio a atletas, em construção). */
export const TRACKS = { parceria: "Ser parceiro do Nosso Pace", apoio_atletas: "Apoiar atletas (em construção)" } as const;
export const INTERESTS = {
  patrocinio: "Patrocínio da plataforma",
  beneficios: "Benefícios para corredores",
  ativacao: "Ativação em corridas",
  dados: "Dados e ranking",
  apoio_atletas: "Apoio a atletas",
} as const;
export const SIZES = ["1-10", "11-50", "51-200", "201-1000", "1000+"] as const;
export const LEAD_STATUS = { NEW: "novo", CONTACTED: "contatado", QUALIFIED: "conversa boa", CLOSED: "fechado" } as const;

export const leadSchema = z.object({
  track: z.enum(["parceria", "apoio_atletas"]),
  company: z.string().trim().min(2, "Informe o nome da empresa").max(120),
  cnpj: z.string().optional().transform((v) => normalizeCnpj(v ?? "") || null).refine((v) => !v || isValidCnpj(v), "CNPJ inválido (confira os números)"),
  contactName: z.string().trim().min(3, "Informe seu nome").max(120),
  contactRole: z.string().trim().max(60).optional().transform((v) => v || null),
  email: z.string().trim().toLowerCase().regex(/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/, "E-mail inválido"),
  phone: z.string().trim().max(20).optional().transform((v) => v || null),
  companySize: z.enum(SIZES).nullable().optional().transform((v) => v ?? null),
  interest: z.array(z.enum(Object.keys(INTERESTS) as [keyof typeof INTERESTS, ...(keyof typeof INTERESTS)[]])).max(5).default([]),
  message: z.string().trim().max(1000).optional().transform((v) => v || null),
  consent: z.literal(true, { message: "É preciso aceitar o contato" }),
});

export async function createLead(input: z.output<typeof leadSchema>) {
  const cnpj = input.cnpj ? await lookupCnpj(input.cnpj) : null;
  const [r] = await (await db()).query<{ id: string }>(
    `insert into sponsor_leads (company, contact_name, contact_role, email, phone, company_size, interest, message, track, cnpj, cnpj_data)
     values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) returning id`,
    [input.company, input.contactName, input.contactRole, input.email, input.phone, input.companySize, input.interest, input.message, input.track, input.cnpj,
     cnpj && cnpj.ok && cnpj.data ? JSON.stringify({ ...cnpj.data, status: cnpj.status }) : null]);
  return r!.id;
}

export async function listLeads(track?: string) {
  return (await db()).query<Record<string, unknown>>(
    `select id, company, contact_name, contact_role, email, phone, company_size, interest, message, status, track, cnpj, cnpj_data, owner_note, assigned_to,
            created_at::text created_at, updated_at::text updated_at
       from sponsor_leads ${track ? "where track = $1" : ""} order by created_at desc limit 300`, track ? [track] : []);
}

export async function updateLead(id: string, patch: { status?: string; note?: string | null; assigned?: string | null }) {
  const d = await db();
  const [before] = await d.query<Record<string, unknown>>(`select status, owner_note, assigned_to from sponsor_leads where id = $1`, [id]);
  if (!before) throw new Error("Empresa não encontrada");
  await d.query(`update sponsor_leads set status = coalesce($2, status), owner_note = $3, assigned_to = $4, updated_at = now() where id = $1`,
    [id, patch.status ?? null, patch.note ?? before.owner_note ?? null, patch.assigned ?? before.assigned_to ?? null]);
  return { before, after: patch };
}
