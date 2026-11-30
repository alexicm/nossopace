"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireCan } from "./access";
import { audit } from "./audit";
import { POLICY, addDistance, editionSchema, previewFile, runFileImport, saveEdition, setPublished, setSourcePolicy, updateGuideEntry } from "./races";

const uuid = (v: unknown) => { const s = String(v ?? ""); if (!/^[0-9a-f-]{36}$/.test(s)) throw new Error("id inválido"); return s; };
const MAX_BYTES = 8 * 1024 * 1024;

export async function saveEditionAction(form: FormData) {
  const staff = await requireCan("races.edit");
  const id = form.get("editionId") ? uuid(form.get("editionId")) : undefined;
  const v = editionSchema.safeParse(Object.fromEntries(form));
  if (!v.success) throw new Error(v.error.issues[0]!.message);
  const editionId = await saveEdition(v.data, id);
  await audit(staff, id ? "edition.update" : "edition.create", { type: "race_edition", id: editionId }, { after: v.data });
  revalidatePath("/admin", "layout");
  if (!id) redirect(`/admin/corridas/${editionId}`);
}

export async function addDistanceAction(form: FormData) {
  const staff = await requireCan("races.edit");
  const id = uuid(form.get("editionId"));
  const std = String(form.get("std") ?? "") || null;
  const label = String(form.get("label") ?? "").trim() || (std ? std : "");
  if (!label) throw new Error("Informe a distância");
  const km = Number(String(form.get("km") ?? "").replace(",", ".")) || null;
  await addDistance(id, label, std, km);
  await audit(staff, "edition.distance_add", { type: "race_edition", id }, { after: { label, std, km } });
  revalidatePath("/admin", "layout");
}

export async function publishAction(form: FormData) {
  const staff = await requireCan("results.publish");
  const id = uuid(form.get("editionId"));
  const publish = form.get("publish") === "1";
  const comment = String(form.get("comment") ?? "").trim().slice(0, 500) || null;
  if (!publish && !comment) throw new Error("Para tirar do ranking, escreva o motivo.");
  const r = await setPublished(id, publish, staff.actor, comment);
  await audit(staff, publish ? "edition.publish" : "edition.unpublish", { type: "race_edition", id }, r);
  revalidatePath("/admin", "layout");
  revalidatePath("/ranking");
}

export async function guideEntryAction(form: FormData) {
  const staff = await requireCan("races.edit");
  const id = uuid(form.get("id"));
  const rp = Number(form.get("rp"));
  const r = await updateGuideEntry(id, {
    label: String(form.get("label") ?? "").trim().slice(0, 120),
    city: String(form.get("city") ?? "").trim() || null,
    state: String(form.get("state") ?? "").trim().toUpperCase().slice(0, 2) || null,
    rp: rp >= 1 && rp <= 5 ? rp : null,
    highlight: String(form.get("highlight") ?? "").trim().slice(0, 300) || null,
    eventSlug: String(form.get("eventSlug") ?? "").trim() || null,
  });
  await audit(staff, "guide.update", { type: "race_guide_entry", id }, r);
  revalidatePath("/admin", "layout");
  revalidatePath("/eventos");
}

export async function sourcePolicyAction(form: FormData) {
  const staff = await requireCan("sources.policy");
  const id = String(form.get("id") ?? "");
  const policy = String(form.get("policy") ?? "");
  const reason = String(form.get("reason") ?? "").trim();
  if (!(policy in POLICY)) throw new Error("Política inválida");
  if (reason.length < 10) throw new Error("Explique o motivo (termos de uso, contrato, autorização…).");
  const r = await setSourcePolicy(id, policy, reason);
  await audit(staff, "source.policy", { type: "data_source", id }, r);
  revalidatePath("/admin", "layout");
}

// ---------- Importação ----------
export type PreviewResult = { ok: true; format: string; total: number; headers: string[]; sample: Record<string, string>[]; guess: Record<string, string> } | { ok: false; error: string };

export async function previewImportAction(form: FormData): Promise<PreviewResult> {
  await requireCan("results.import");
  const file = form.get("file");
  if (!(file instanceof File) || file.size === 0) return { ok: false, error: "Escolha um arquivo CSV, XLSX ou JSON." };
  if (file.size > MAX_BYTES) return { ok: false, error: "Arquivo maior que 8 MB: use a importação pela linha de comando (worker)." };
  try {
    const p = await previewFile(new Uint8Array(await file.arrayBuffer()), file.name, String(form.get("delimiter") ?? "") || undefined);
    if (!p.total) return { ok: false, error: "Não achamos linhas nesse arquivo. Confira o separador (vírgula ou ponto e vírgula)." };
    return { ok: true, ...p, guess: p.guess as Record<string, string> };
  } catch (e) {
    return { ok: false, error: `Não deu para ler o arquivo: ${String((e as Error).message).slice(0, 160)}` };
  }
}

export async function runImportAction(form: FormData): Promise<{ ok: true; jobId: string } | { ok: false; error: string }> {
  const staff = await requireCan("results.import");
  const file = form.get("file");
  if (!(file instanceof File) || file.size === 0 || file.size > MAX_BYTES) return { ok: false, error: "Arquivo inválido." };
  let config: unknown;
  try { config = JSON.parse(String(form.get("config") ?? "{}")); } catch { return { ok: false, error: "Configuração inválida." }; }
  try {
    const out = await runFileImport(new Uint8Array(await file.arrayBuffer()), file.name, config, staff.actor);
    await audit(staff, "import.run", { type: "extraction_job", id: out.jobId }, { after: out });
    revalidatePath("/admin", "layout");
    return { ok: true, jobId: out.jobId };
  } catch (e) {
    return { ok: false, error: String((e as Error).message).slice(0, 300) };
  }
}
