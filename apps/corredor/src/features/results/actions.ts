"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { currentProfile } from "@/lib/server/auth";
import { requireCan } from "@/features/admin/access";
import { rateLimit } from "@/lib/server/rate-limit";
import { sendEmail } from "@/lib/server/email";
import { findCandidates, ownerEmail, reviewClaim, submitClaim, withdrawClaim, type Candidate } from "./service";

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
  const staff = await requireCan("claims.review");
  const d = String(form.get("decision"));
  const decision = d === "APPROVED" ? "APPROVED" : d === "EVIDENCE_REQUESTED" ? "EVIDENCE_REQUESTED" : "REJECTED";
  const athleteId = String(form.get("athleteId"));
  const reason = String(form.get("reason") ?? "").slice(0, 300);
  await reviewClaim(staff.actor, athleteId, String(form.get("resultId")), decision, reason);
  // Aviso ao corredor (sem travar a revisão se o e-mail falhar).
  const to = await ownerEmail(athleteId);
  if (to && !to.endsWith(".invalid")) {
    const msg = decision === "APPROVED" ? "Boa! Conferimos sua corrida e ela já está no seu perfil, com medalhas e melhores tempos."
      : decision === "EVIDENCE_REQUESTED" ? `Precisamos de um comprovante para conferir sua corrida (foto do número de peito, certificado ou e-mail da inscrição). Envie em Meus documentos e peça de novo.${reason ? ` Recado da equipe: ${reason}` : ""}`
      : `Não conseguimos confirmar que essa corrida é sua.${reason ? ` Motivo: ${reason}` : ""} Se achar que é engano, peça de novo com um comprovante.`;
    await sendEmail(to, "Atualização do seu pedido no Nosso Pace", `<p style="font-family:sans-serif">${msg}</p>`, msg).catch(() => {});
  }
  revalidatePath("/admin", "layout");
  revalidatePath("/minha-conta", "layout");
}
