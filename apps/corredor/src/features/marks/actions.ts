"use server";
import { revalidatePath } from "next/cache";
import { currentProfile } from "@/lib/server/auth";
import { rateLimit } from "@/lib/server/rate-limit";
import { requireCan } from "@/features/admin/access";
import { audit } from "@/features/admin/audit";
import { sendEmail } from "@/lib/server/email";
import { ownerEmail } from "@/features/results/service";
import { approveMark, markSchema, rejectMark, reportMark } from "./service";

/** Corredor: "não achei minha prova" → informa a marca (fica em conferência). */
export async function reportMarkAction(input: unknown): Promise<{ ok: true } | { ok: false; error: string; field?: string }> {
  const p = await currentProfile();
  if (!p?.athlete_id || p.status !== "ACTIVE") return { ok: false, error: "Entre na sua conta para cadastrar sua marca." };
  if (!(await rateLimit("mark-report", p.id, 15, 86400))) return { ok: false, error: "Muitas marcas hoje. Tente amanhã." };
  const v = markSchema.safeParse(input);
  if (!v.success) return { ok: false, error: v.error.issues[0]!.message, field: String(v.error.issues[0]!.path[0]) };
  try { await reportMark(p.athlete_id, v.data); } catch (e) { return { ok: false, error: String((e as Error).message) }; }
  revalidatePath("/minha-conta", "layout");
  revalidatePath("/admin", "layout");
  return { ok: true };
}

const uuid = (v: unknown) => { const s = String(v ?? ""); if (!/^[0-9a-f-]{36}$/.test(s)) throw new Error("id inválido"); return s; };

async function notify(athleteId: string, msg: string) {
  const to = await ownerEmail(athleteId);
  if (to && !to.endsWith(".invalid")) await sendEmail(to, "Sua marca no Nosso Pace", `<p style="font-family:sans-serif">${msg}</p>`, msg).catch(() => {});
}

export async function approveMarkAction(form: FormData) {
  const staff = await requireCan("marks.review");
  const id = uuid(form.get("id"));
  const inRanking = form.get("inRanking") === "1";
  const r = await approveMark(id, staff.actor, { inRanking, eventName: String(form.get("eventName") ?? "").trim() || null, note: String(form.get("note") ?? "").trim() || null });
  await audit(staff, "mark.approve", { type: "reported_mark", id }, { after: r });
  const athlete = String(form.get("athleteId") ?? "");
  if (/^[0-9a-f-]{36}$/.test(athlete)) await notify(athlete, inRanking ? "Conferimos sua marca: ela já está no seu perfil e no ranking do Brasil." : "Conferimos sua marca: ela já está no seu perfil.");
  revalidatePath("/admin", "layout");
  revalidatePath("/ranking");
}

export async function rejectMarkAction(form: FormData) {
  const staff = await requireCan("marks.review");
  const id = uuid(form.get("id"));
  const note = String(form.get("note") ?? "").trim();
  if (note.length < 5) throw new Error("Escreva o motivo (o corredor recebe).");
  await rejectMark(id, staff.actor, note);
  await audit(staff, "mark.reject", { type: "reported_mark", id }, { after: { note } });
  const athlete = String(form.get("athleteId") ?? "");
  if (/^[0-9a-f-]{36}$/.test(athlete)) await notify(athlete, `Não conseguimos confirmar sua marca. Motivo: ${note}. Você pode enviar de novo com um comprovante.`);
  revalidatePath("/admin", "layout");
}
