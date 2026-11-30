import "server-only";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import { currentProfile, normalizeEmail, type Profile } from "@/lib/server/auth";
import { db } from "@/lib/server/db";
import { hmac, safeEqual } from "@/lib/server/crypto";
import { DEMO_ENABLED } from "@/lib/server/demo";
import { can, type Action, type StaffRole } from "./roles";

/** Painel de exemplo (link público): cookie assinado, papel "demo" (só leitura). */
export const ADMIN_DEMO_COOKIE = "np_admin_demo";
export const adminDemoToken = () => `v1.${hmac("admin-demo:v1")}`;
const isAdminDemo = (t: string | undefined) => DEMO_ENABLED && !!t && safeEqual(t, adminDemoToken());

/** Papel de uma conta: ADMIN_EMAILS (dono, nunca fica sem acesso) ou staff_members ativo. */
export async function staffRole(p: Profile | null): Promise<StaffRole | null> {
  if (!p) return null;
  const email = normalizeEmail(p.email);
  const owners = (process.env.ADMIN_EMAILS ?? "").split(",").map(normalizeEmail).filter(Boolean);
  if (owners.includes(email)) return "owner";
  const [m] = await (await db()).query<{ role: StaffRole }>(`select role from staff_members where email = $1 and active`, [email]);
  return m?.role ?? null;
}

export interface Staff {
  role: StaffRole;
  /** Quem aparece no registro de atividades. */
  actor: string;
  profileId: string | null;
  demo: boolean;
}

/** Quem está usando o painel agora (ou null). */
export async function currentStaff(): Promise<Staff | null> {
  const p = await currentProfile();
  const role = await staffRole(p);
  if (role && p) return { role, actor: normalizeEmail(p.email), profileId: p.id, demo: false };
  if (isAdminDemo((await cookies()).get(ADMIN_DEMO_COOKIE)?.value)) return { role: "demo", actor: "painel-de-exemplo", profileId: null, demo: true };
  return null;
}

/** Para páginas: sem acesso = 404 (o painel não se anuncia). */
export async function requireStaff(): Promise<Staff> {
  const s = await currentStaff();
  if (!s) notFound();
  return s;
}

/** Para ações no servidor: confere o papel SEMPRE (o botão escondido não basta). */
export async function requireCan(action: Action): Promise<Staff> {
  const s = await currentStaff();
  if (!s) throw new Error("sem permissão");
  if (s.demo) throw new Error("Painel de exemplo: nada pode ser alterado.");
  if (!can(s.role, action)) throw new Error("Seu papel não permite esta ação.");
  return s;
}
