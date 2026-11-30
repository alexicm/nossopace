"use server";
import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { currentProfile } from "@/lib/server/auth";
import { rateLimit } from "@/lib/server/rate-limit";
import { lookupCnpj, type CnpjInfo, type CnpjStatus } from "@/lib/server/cnpj";
import { lookupAddress } from "@/lib/server/cep";
import { SIGNUP_OPEN } from "@/lib/server/launch";
import { requireCan } from "@/features/admin/access";
import { audit } from "@/features/admin/audit";
import { clubSchema, linkAlias, recheckClubCnpj, reviewClub, saveClub, unlinkAlias } from "./service";

async function ip() {
  const h = await headers();
  return h.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "local";
}

/** Consulta pública do CNPJ (usada nos formulários de assessoria e de empresa). */
export async function checkCnpjAction(cnpj: string): Promise<{ ok: true; status: CnpjStatus; data: CnpjInfo | null } | { ok: false; error: string }> {
  if (!(await rateLimit("cnpj-ip", await ip(), 30, 3600))) return { ok: false, error: "Muitas consultas. Tente de novo em alguns minutos." };
  const r = await lookupCnpj(cnpj);
  if (!r.ok) return { ok: false, error: "CNPJ inválido: confira os números." };
  return r;
}

export async function addressAction(cep: string) {
  if (!(await rateLimit("cep-ip", await ip(), 60, 3600))) return { ok: false as const, error: "Muitas consultas." };
  const r = await lookupAddress(cep);
  return r.ok ? r : { ok: false as const, error: r.error === "NOT_FOUND" ? "CEP não encontrado." : r.error === "INVALID" ? "CEP com 8 números." : "Não deu para consultar o CEP agora. Preencha à mão." };
}

/** Salva o cadastro da assessoria (dono logado). No pré-lançamento sem banco definitivo: demonstração, nada é gravado. */
export async function saveClubAction(input: unknown): Promise<{ ok: true; demo?: boolean } | { ok: false; error: string; field?: string }> {
  const v = clubSchema.safeParse(input);
  if (!v.success) return { ok: false, error: v.error.issues[0]!.message, field: String(v.error.issues[0]!.path[0]) };
  if (!SIGNUP_OPEN) return { ok: true, demo: true };
  const p = await currentProfile();
  if (!p) return { ok: false, error: "Sessão expirada. Entre de novo com seu e-mail." };
  const r = await saveClub(p, v.data);
  if (!r.ok) return r;
  revalidatePath("/assessoria");
  revalidatePath("/admin", "layout");
  return { ok: true };
}

// ---------- Painel ----------
export async function reviewClubAction(form: FormData) {
  const staff = await requireCan("clubs.review");
  const id = String(form.get("id"));
  const d = String(form.get("decision"));
  const decision = d === "APROVADA" ? "APROVADA" : d === "RECUSADA" ? "RECUSADA" : "EM_ANALISE";
  const note = String(form.get("note") ?? "").trim().slice(0, 300) || null;
  if (decision === "RECUSADA" && !note) throw new Error("Para recusar, escreva o motivo (a assessoria vai ver).");
  const r = await reviewClub(staff.actor, id, decision, note);
  await audit(staff, `club.${decision.toLowerCase()}`, { type: "running_club", id }, r);
  revalidatePath("/admin", "layout");
}

export async function recheckCnpjAction(form: FormData) {
  const staff = await requireCan("clubs.review");
  const id = String(form.get("id"));
  const status = await recheckClubCnpj(id);
  await audit(staff, "club.cnpj_recheck", { type: "running_club", id }, { after: { status } });
  revalidatePath("/admin", "layout");
}

export async function linkAliasAction(form: FormData) {
  const staff = await requireCan("clubs.review");
  const id = String(form.get("id"));
  const key = await linkAlias(staff.actor, id, String(form.get("team") ?? ""));
  await audit(staff, "club.alias_link", { type: "running_club", id }, { after: { team_key: key } });
  revalidatePath("/admin", "layout");
  revalidatePath("/ranking");
}

export async function unlinkAliasAction(form: FormData) {
  const staff = await requireCan("clubs.review");
  const id = String(form.get("id"));
  const key = String(form.get("key"));
  await unlinkAlias(id, key);
  await audit(staff, "club.alias_unlink", { type: "running_club", id }, { before: { team_key: key } });
  revalidatePath("/admin", "layout");
  revalidatePath("/ranking");
}
