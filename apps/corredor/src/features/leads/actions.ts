"use server";
import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { rateLimit } from "@/lib/server/rate-limit";
import { verifyTurnstile } from "@/lib/server/turnstile";
import { SIGNUP_OPEN } from "@/lib/server/launch";
import { track } from "@/lib/server/analytics";
import { requireCan } from "@/features/admin/access";
import { audit } from "@/features/admin/audit";
import { createLead, leadSchema, LEAD_STATUS, updateLead } from "./service";

/** Formulário público de empresas. Pré-lançamento sem banco definitivo: demonstração, nada é gravado. */
export async function createLeadAction(input: unknown, turnstileToken?: string): Promise<{ ok: true; demo?: boolean } | { ok: false; error: string; field?: string }> {
  const v = leadSchema.safeParse(input);
  if (!v.success) return { ok: false, error: v.error.issues[0]!.message, field: String(v.error.issues[0]!.path[0]) };
  const h = await headers();
  const ip = h.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "local";
  if (!(await rateLimit("lead-ip", ip, 5, 3600))) return { ok: false, error: "Muitos envios. Tente de novo mais tarde." };
  if (!(await verifyTurnstile(turnstileToken))) return { ok: false, error: "Verificação anti-robô falhou. Recarregue a página." };
  if (!SIGNUP_OPEN) return { ok: true, demo: true };
  await createLead(v.data);
  await track("sponsor_form_submitted", { track: v.data.track });
  revalidatePath("/admin", "layout");
  return { ok: true };
}

export async function updateLeadAction(form: FormData) {
  const staff = await requireCan("leads.manage");
  const id = String(form.get("id"));
  const status = String(form.get("status") ?? "");
  const r = await updateLead(id, {
    status: status in LEAD_STATUS ? status : undefined,
    note: form.has("note") ? String(form.get("note")).trim().slice(0, 1000) || null : undefined,
    assigned: form.has("assigned") ? String(form.get("assigned")).trim().toLowerCase() || null : undefined,
  });
  await audit(staff, "lead.update", { type: "sponsor_lead", id }, r);
  revalidatePath("/admin", "layout");
}
