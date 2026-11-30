"use server";
import { revalidatePath } from "next/cache";
import { requireCan } from "./access";
import { audit } from "./audit";
import { ISSUE_STATUS, deactivateStaff, publishSnapshots, recalcRankings, setConflict, setIssues, upsertStaff } from "./quality";

const uuid = (v: unknown) => { const s = String(v ?? ""); if (!/^[0-9a-f-]{36}$/.test(s)) throw new Error("id inválido"); return s; };

export async function conflictAction(form: FormData) {
  const staff = await requireCan("quality.review");
  const id = uuid(form.get("id"));
  const status = form.get("status") === "IGNORED" ? "IGNORED" : "RESOLVED";
  const resolution = String(form.get("resolution") ?? "").trim().slice(0, 500);
  if (!resolution) throw new Error("Escreva o que decidiu (fica registrado).");
  const r = await setConflict(id, status, resolution);
  await audit(staff, "quality.conflict", { type: "result_conflict", id }, r);
  revalidatePath("/admin", "layout");
}

export async function issuesAction(form: FormData) {
  const staff = await requireCan("quality.review");
  const status = String(form.get("status")) as keyof typeof ISSUE_STATUS;
  if (!(status in ISSUE_STATUS)) throw new Error("situação inválida");
  const ids = form.getAll("ids").map(uuid);
  const r = await setIssues(ids, status);
  await audit(staff, "quality.issues", { type: "quality_issue", id: ids[0] ?? null }, { after: r });
  revalidatePath("/admin", "layout");
}

export async function recalcAction() {
  const staff = await requireCan("ranking.publish");
  const r = await recalcRankings();
  await audit(staff, "ranking.recalc", { type: "ranking" }, { after: r.map((x) => ({ rule: x.rule, entries: x.entries, reused: x.reused })) });
  revalidatePath("/admin", "layout");
}

export async function publishSnapshotsAction(form: FormData) {
  const staff = await requireCan("ranking.publish");
  const ids = form.getAll("ids").map(uuid);
  const r = await publishSnapshots(ids);
  await audit(staff, "ranking.publish", { type: "ranking_snapshot", id: ids[0] ?? null }, { after: r });
  revalidatePath("/admin", "layout");
}

export async function staffAction(form: FormData) {
  const staff = await requireCan("team.manage");
  const email = String(form.get("email") ?? "").trim().toLowerCase();
  if (email === staff.actor) throw new Error("Você não pode mudar o seu próprio papel.");
  if (form.get("op") === "deactivate") {
    const r = await deactivateStaff(email, staff.role);
    await audit(staff, "staff.deactivate", { type: "staff_member", id: email }, r);
  } else {
    const r = await upsertStaff(email, String(form.get("role") ?? ""), staff.actor, staff.role);
    await audit(staff, "staff.upsert", { type: "staff_member", id: email }, r);
  }
  revalidatePath("/admin", "layout");
}
