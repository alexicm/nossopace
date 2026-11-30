"use server";
import { revalidatePath } from "next/cache";
import { pdfLines } from "@trb/adapters";
import { rateLimit } from "@/lib/server/rate-limit";
import { sniff } from "@/lib/server/storage";
import { requireCan } from "./access";
import { audit } from "./audit";
import { extractRaces, featuredSchema, saveFeatured, setFeaturedStatus, type ExtractedRace } from "./featured";

export async function saveFeaturedAction(input: unknown, id?: string, intakeId?: string | null): Promise<{ ok: true; id: string } | { ok: false; error: string; field?: string }> {
  const staff = await requireCan("races.edit");
  const v = featuredSchema.safeParse(input);
  if (!v.success) return { ok: false, error: v.error.issues[0]!.message, field: String(v.error.issues[0]!.path[0]) };
  const r = await saveFeatured(v.data, staff.actor, id, intakeId ? "ia" : "manual", intakeId ?? null);
  await audit(staff, id ? "featured.update" : "featured.create", { type: "featured_race", id: r.id }, { before: r.before, after: v.data });
  revalidatePath("/admin", "layout");
  return { ok: true, id: r.id };
}

export async function featuredStatusAction(form: FormData) {
  const staff = await requireCan("races.edit");
  const id = String(form.get("id") ?? "");
  if (!/^[0-9a-f-]{36}$/.test(id)) throw new Error("id inválido");
  const status = String(form.get("status")) as "RASCUNHO" | "PUBLICADA" | "ARQUIVADA";
  if (!["RASCUNHO", "PUBLICADA", "ARQUIVADA"].includes(status)) throw new Error("situação inválida");
  await setFeaturedStatus(id, status);
  await audit(staff, `featured.${status.toLowerCase()}`, { type: "featured_race", id });
  revalidatePath("/admin", "layout");
}

const MAX_IMG = 5 * 1024 * 1024;
const MAX_PDF = 10 * 1024 * 1024;

/** Lê texto + imagens + PDFs com a IA e devolve as provas organizadas (ainda não salva nada). */
export async function extractRacesAction(form: FormData): Promise<{ ok: true; intakeId: string; races: ExtractedRace[]; notes: string } | { ok: false; error: string }> {
  const staff = await requireCan("races.edit");
  if (!(await rateLimit("ai-intake", staff.actor, 30, 3600))) return { ok: false, error: "Muitas leituras nesta hora. Tente daqui a pouco." };
  let text = String(form.get("text") ?? "").slice(0, 30000);
  const year = Number(form.get("year")) || new Date().getFullYear();
  const images: { mime: string; base64: string }[] = [];
  for (const f of form.getAll("files")) {
    if (!(f instanceof File) || f.size === 0) continue;
    const buf = Buffer.from(await f.arrayBuffer());
    const kind = sniff(buf, ["image/jpeg", "image/png", "image/webp", "application/pdf"]);
    if (!kind) return { ok: false, error: `${f.name}: use imagem (JPG, PNG, WebP) ou PDF.` };
    if (kind.mime === "application/pdf") {
      if (buf.length > MAX_PDF) return { ok: false, error: `${f.name}: PDF maior que 10 MB.` };
      const lines = await pdfLines(new Uint8Array(buf), { maxPages: 30 }).catch(() => []);
      text += `\n\n--- conteúdo do PDF ${f.name} ---\n${lines.map((l) => l.items.map((i) => i.s).join(" ")).join("\n").slice(0, 30000)}`;
    } else {
      if (buf.length > MAX_IMG) return { ok: false, error: `${f.name}: imagem maior que 5 MB.` };
      if (images.length >= 8) return { ok: false, error: "No máximo 8 imagens por vez." };
      images.push({ mime: kind.mime, base64: buf.toString("base64") });
    }
  }
  if (!text.trim() && !images.length) return { ok: false, error: "Cole um texto ou anexe imagens/PDF." };
  try {
    const r = await extractRaces({ text, images, year, actor: staff.actor });
    await audit(staff, "featured.ai_read", { type: "race_intake", id: r.intakeId }, { after: { races: r.races.length, images: images.length, tokens: r.tokens } });
    return { ok: true, intakeId: r.intakeId, races: r.races, notes: r.notes };
  } catch (e) {
    return { ok: false, error: String((e as Error).message).slice(0, 300) };
  }
}
