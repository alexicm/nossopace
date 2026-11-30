"use server";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { currentProfile, requestCode, signOut, verifyCode } from "@/lib/server/auth";
import { verifyTurnstile } from "@/lib/server/turnstile";
import { track } from "@/lib/server/analytics";
import {
  accountSchema, identificationSchema, issueIdentity, locationSchema, saveAccount, saveIdentification, saveLocation, saveSports, sportsSchema,
  type IssuedIdentity,
} from "./service";

export type ActionResult<T = undefined> = { ok: true; data?: T } | { ok: false; error: string; field?: string };

async function ip() {
  const h = await headers();
  return h.get("x-forwarded-for")?.split(",")[0]?.trim() ?? h.get("x-real-ip") ?? "local";
}

export async function requestCodeAction(email: string, turnstileToken?: string): Promise<ActionResult<{ devCode?: string }>> {
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim())) return { ok: false, error: "E-mail inválido", field: "email" };
  if (!(await verifyTurnstile(turnstileToken))) return { ok: false, error: "Verificação anti-robô falhou. Recarregue a página." };
  const r = await requestCode(email, await ip());
  if (!r.ok) return { ok: false, error: r.error };
  await track("registration_started", {});
  return { ok: true, data: { devCode: r.devCode } };
}

export async function verifyCodeAction(email: string, code: string): Promise<ActionResult<{ step: number; status: string }>> {
  if (!/^\d{6}$/.test(code.trim())) return { ok: false, error: "O código tem 6 dígitos", field: "code" };
  const r = await verifyCode(email, code);
  if (!r.ok) return { ok: false, error: r.error, field: "code" };
  await track("email_verified", {});
  return { ok: true, data: { step: r.profile.onboarding_step, status: r.profile.status } };
}

async function requireProfile() {
  const p = await currentProfile();
  if (!p) throw new Error("Sessão expirada. Entre novamente.");
  return p;
}

export async function saveAccountAction(input: unknown): Promise<ActionResult> {
  const p = await requireProfile();
  const parsed = accountSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]!.message, field: String(parsed.error.issues[0]!.path[0]) };
  await saveAccount(p, parsed.data);
  await track("registration_step_completed", { step: 1 });
  return { ok: true };
}

export async function saveIdentificationAction(input: unknown): Promise<ActionResult> {
  const p = await requireProfile();
  const parsed = identificationSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]!.message, field: String(parsed.error.issues[0]!.path[0]) };
  const r = await saveIdentification(p, parsed.data);
  if (!r.ok) return r;
  await track("registration_step_completed", { step: 2 });
  return { ok: true };
}

export async function saveLocationAction(input: unknown): Promise<ActionResult<{ city: string; uf: string }>> {
  const p = await requireProfile();
  const parsed = locationSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]!.message };
  const r = await saveLocation(p, parsed.data);
  if (!r.ok) return r;
  await track("registration_step_completed", { step: 3, uf: r.uf });
  return { ok: true, data: { city: r.city, uf: r.uf } };
}

export async function skipPhotoAction(): Promise<ActionResult> {
  const p = await requireProfile();
  const { db } = await import("@/lib/server/db");
  await (await db()).query(`update profiles set onboarding_step = greatest(onboarding_step, 5) where id = $1`, [p.id]);
  await track("registration_step_completed", { step: 4, photo: false });
  return { ok: true };
}

export async function saveSportsAction(input: unknown): Promise<ActionResult> {
  const p = await requireProfile();
  const parsed = sportsSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]!.message };
  await saveSports(p, parsed.data);
  await track("registration_step_completed", { step: 5 });
  return { ok: true };
}

export async function issueIdentityAction(): Promise<ActionResult<IssuedIdentity>> {
  const p = await requireProfile();
  try {
    const id = await issueIdentity(p);
    await track("registration_completed", {});
    await track("identity_issued", { founder: id.founderNumber !== null });
    return { ok: true, data: id };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Falha na emissão" };
  }
}

export async function signOutAction() {
  await signOut();
  redirect("/");
}
