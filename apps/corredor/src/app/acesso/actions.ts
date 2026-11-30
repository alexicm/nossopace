"use server";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { GATE_COOKIE, gateEnabled, gateToken, sameToken } from "@/lib/gate";
import { rateLimit } from "@/lib/server/rate-limit";

/** Confere a senha do site. Limite de tentativas por IP (a senha tem 6 números: sem limite, dava para adivinhar). */
export async function unlockAction(_: unknown, form: FormData): Promise<{ error: string } | undefined> {
  if (!gateEnabled()) redirect("/");
  const h = await headers();
  const ip = h.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "local";
  if (!(await rateLimit("gate-ip", ip, 8, 900))) return { error: "Muitas tentativas. Espere 15 minutos." };
  const pass = String(form.get("senha") ?? "").trim();
  const ok = sameToken(await gateToken(pass), await gateToken(process.env.SITE_PASSWORD!));
  if (!ok) return { error: "Senha errada." };
  (await cookies()).set(GATE_COOKIE, await gateToken(pass), { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: 30 * 86400 });
  const back = String(form.get("volta") ?? "/");
  redirect(back.startsWith("/") && !back.startsWith("//") ? back : "/");
}
