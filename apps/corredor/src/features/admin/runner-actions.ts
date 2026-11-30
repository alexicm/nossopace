"use server";
import { revalidatePath } from "next/cache";
import { requireCan } from "./access";
import { audit } from "./audit";
import { anonymizeAccount, renameRunner, rotateIdentityToken, setIdentityStatus, setPrivacyRequest, LGPD_STATUS } from "./runners";

const id = (form: FormData, k = "profileId") => {
  const v = String(form.get(k) ?? "");
  if (!/^[0-9a-f-]{36}$/.test(v)) throw new Error("id inválido");
  return v;
};

export async function setIdentityStatusAction(form: FormData) {
  const staff = await requireCan("runners.manage");
  const pid = id(form);
  const status = form.get("status") === "ACTIVE" ? "ACTIVE" : "SUSPENDED";
  const reason = String(form.get("reason") ?? "").trim().slice(0, 300);
  if (status === "SUSPENDED" && !reason) throw new Error("Para suspender, escreva o motivo.");
  const r = await setIdentityStatus(pid, status);
  await audit(staff, status === "ACTIVE" ? "identity.reactivate" : "identity.suspend", { type: "profile", id: pid }, { ...r, after: { ...r.after, reason } });
  revalidatePath("/admin", "layout");
}

export async function rotateTokenStaffAction(form: FormData) {
  const staff = await requireCan("runners.manage");
  const pid = id(form);
  await rotateIdentityToken(pid);
  await audit(staff, "identity.token_rotate", { type: "profile", id: pid });
  revalidatePath("/admin", "layout");
}

export async function renameRunnerAction(form: FormData) {
  const staff = await requireCan("runners.manage");
  const pid = id(form);
  const r = await renameRunner(pid, String(form.get("name") ?? ""));
  await audit(staff, "identity.rename", { type: "profile", id: pid }, r);
  revalidatePath("/admin", "layout");
}

export async function privacyRequestAction(form: FormData) {
  const staff = await requireCan("lgpd.manage");
  const rid = id(form, "requestId");
  const status = String(form.get("status")) as keyof typeof LGPD_STATUS;
  if (!(status in LGPD_STATUS)) throw new Error("situação inválida");
  const resolution = String(form.get("resolution") ?? "").trim().slice(0, 1000) || null;
  if ((status === "DONE" || status === "REJECTED") && !resolution) throw new Error("Escreva o que foi feito (a pessoa recebe essa resposta).");
  const r = await setPrivacyRequest(rid, status, resolution);
  await audit(staff, `lgpd.${status.toLowerCase()}`, { type: "privacy_request", id: rid }, r);
  revalidatePath("/admin", "layout");
}

/** Exclusão de verdade (irreversível): exige digitar EXCLUIR. Conclui o pedido LGPD junto. */
export async function anonymizeAction(form: FormData) {
  const staff = await requireCan("lgpd.manage");
  const pid = id(form);
  if (String(form.get("confirm") ?? "").trim().toUpperCase() !== "EXCLUIR") throw new Error("Para confirmar, digite EXCLUIR.");
  const r = await anonymizeAccount(pid);
  await audit(staff, "lgpd.anonymize", { type: "profile", id: pid }, { after: r });
  const rid = String(form.get("requestId") ?? "");
  if (/^[0-9a-f-]{36}$/.test(rid)) {
    const rr = await setPrivacyRequest(rid, "DONE", "Conta e dados pessoais apagados. Resultados oficiais seguem publicados, sem ligação com a pessoa.");
    await audit(staff, "lgpd.done", { type: "privacy_request", id: rid }, rr);
  }
  revalidatePath("/admin", "layout");
}
