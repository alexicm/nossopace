"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { currentProfile, isAdmin } from "@/lib/server/auth";
import { rateLimit } from "@/lib/server/rate-limit";
import { findCandidates, reviewClaim, submitClaim, withdrawClaim, type Candidate } from "./service";

async function me() {
  const p = await currentProfile();
  if (!p?.athlete_id || p.status !== "ACTIVE") throw new Error("Sessão expirada");
  return p;
}

export async function searchCandidatesAction(query: string): Promise<{ ok: true; data: Candidate[] } | { ok: false; error: string }> {
  const p = await me();
  if (!(await rateLimit("claim-search", p.id, 60, 3600))) return { ok: false, error: "Muitas buscas. Aguarde um pouco." };
  return { ok: true, data: await findCandidates(p.athlete_id!, query.slice(0, 80)) };
}

const claimSchema = z.object({ resultId: z.string().uuid(), bib: z.string().trim().max(10), note: z.string().max(500).default(""), documentId: z.string().uuid().nullable().default(null) });

export async function submitClaimAction(input: unknown) {
  const p = await me();
  if (!(await rateLimit("claim-submit", p.id, 30, 3600))) return { ok: false as const, error: "Muitos pedidos. Aguarde um pouco." };
  const v = claimSchema.safeParse(input);
  if (!v.success) return { ok: false as const, error: "Dados inválidos" };
  if (!v.data.bib) return { ok: false as const, error: "Informe o número de peito que você usou nessa prova." };
  const r = await submitClaim(p.athlete_id!, v.data.resultId, v.data.bib, v.data.note, v.data.documentId);
  revalidatePath("/minha-conta", "layout");
  return r;
}

export async function withdrawClaimAction(resultId: string) {
  const p = await me();
  await withdrawClaim(p.athlete_id!, resultId);
  revalidatePath("/minha-conta", "layout");
}

export async function reviewClaimAction(form: FormData) {
  const p = await currentProfile();
  if (!(await isAdmin(p))) throw new Error("sem permissão");
  const decision = form.get("decision") === "APPROVED" ? "APPROVED" : "REJECTED";
  await reviewClaim(p!.id, String(form.get("athleteId")), String(form.get("resultId")), decision, String(form.get("reason") ?? ""));
  revalidatePath("/admin");
}
