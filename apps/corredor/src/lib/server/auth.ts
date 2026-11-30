import "server-only";
import { SIGNUP_OPEN } from "./launch";
import { DEMO_COOKIE, ensureDemoProfile, parseDemoToken } from "./demo";
import { cookies } from "next/headers";
import { db } from "./db";
import { hmac, otpCode, randomToken, safeEqual } from "./crypto";
import { rateLimit } from "./rate-limit";
import { sendEmail } from "./email";
import { BRAND } from "@/config/brand";

/**
 * Autenticação sem senha por código no e-mail (OTP de 6 dígitos, 10 min, 5 tentativas).
 * Sessão: token opaco em cookie httpOnly; no banco só o HMAC do token.
 * Com Supabase Auth configurado, este módulo é substituído pelo provider do Supabase
 * (mesma interface: requestCode / verifyCode / currentProfile / signOut). Ver docs/SECURITY.md.
 */
const SESSION_COOKIE = "rz_session";
const SESSION_DAYS = 30;

export interface Profile {
  id: string;
  email: string;
  full_name: string | null;
  athlete_id: string | null;
  onboarding_step: number;
  status: string;
  invite_code: string;
}

export const normalizeEmail = (e: string) => e.trim().toLowerCase();

export async function requestCode(emailRaw: string, ipHint: string): Promise<{ ok: true; devCode?: string } | { ok: false; error: string }> {
  if (!SIGNUP_OPEN) return { ok: false, error: "O cadastro ainda não está aberto." };
  const email = normalizeEmail(emailRaw);
  if (!(await rateLimit("otp-email", email, 5, 3600)) || !(await rateLimit("otp-ip", ipHint, 20, 3600))) {
    return { ok: false, error: "Muitas tentativas. Aguarde alguns minutos e tente de novo." };
  }
  const code = otpCode();
  const d = await db();
  await d.query(`insert into auth_otp_codes (email, code_hmac, expires_at) values ($1, $2, now() + interval '10 minutes')`, [email, hmac(`${email}:${code}`)]);
  const { delivered } = await sendEmail(
    email,
    `${code} é o seu código Nosso Pace`,
    `<p style="font-family:sans-serif">Seu código de acesso: <strong style="font-size:24px;letter-spacing:4px">${code}</strong></p><p style="font-family:sans-serif;color:#555">Vale por 10 minutos. Se não foi você, ignore este e-mail.</p>`,
    `Seu código de acesso: ${code}\nVale por 10 minutos. Se não foi você, ignore este e-mail.`,
  );
  // Modo demonstração (sem Resend, fora de produção): o código é devolvido para a tela, com aviso explícito.
  return delivered ? { ok: true } : { ok: true, devCode: process.env.NODE_ENV !== "production" ? code : undefined };
}

export async function verifyCode(emailRaw: string, code: string): Promise<{ ok: true; profile: Profile; isNew: boolean } | { ok: false; error: string }> {
  const email = normalizeEmail(emailRaw);
  const d = await db();
  const [otp] = await d.query<{ id: string; code_hmac: string; attempts: number }>(
    `select id, code_hmac, attempts from auth_otp_codes where lower(email) = $1 and consumed_at is null and expires_at > now() order by created_at desc limit 1`, [email]);
  if (!otp) return { ok: false, error: "Código expirado. Peça um novo." };
  if (otp.attempts >= 5) return { ok: false, error: "Tentativas esgotadas. Peça um novo código." };
  if (!safeEqual(otp.code_hmac, hmac(`${email}:${code.trim()}`))) {
    await d.query(`update auth_otp_codes set attempts = attempts + 1 where id = $1`, [otp.id]);
    return { ok: false, error: "Código incorreto." };
  }
  await d.query(`update auth_otp_codes set consumed_at = now() where id = $1`, [otp.id]);
  let [profile] = await d.query<Profile>(`select * from profiles where lower(email) = $1`, [email]);
  const isNew = !profile;
  if (!profile) {
    [profile] = await d.query<Profile>(`insert into profiles (email, email_verified_at) values ($1, now()) returning *`, [email]);
  } else if (!(profile as unknown as { email_verified_at: string | null }).email_verified_at) {
    await d.query(`update profiles set email_verified_at = now() where id = $1`, [profile.id]);
  }
  await createSession(profile!.id);
  return { ok: true, profile: profile!, isNew };
}

async function createSession(profileId: string) {
  const token = randomToken(32);
  const d = await db();
  await d.query(`insert into auth_sessions (profile_id, token_hmac, expires_at) values ($1, $2, now() + interval '${SESSION_DAYS} days')`, [profileId, hmac(token)]);
  (await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_DAYS * 86400,
  });
}

export async function currentProfile(): Promise<Profile | null> {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (!token) {
    // Perfil de demonstração (dados simulados, cookie assinado).
    const demoId = parseDemoToken(jar.get(DEMO_COOKIE)?.value);
    if (!demoId) return null;
    await ensureDemoProfile(demoId);
    const [dp] = await (await db()).query<Profile>(`select * from profiles where id = $1`, [demoId]);
    return dp ?? null;
  }
  const d = await db();
  const [p] = await d.query<Profile>(
    `select p.* from auth_sessions s join profiles p on p.id = s.profile_id
      where s.token_hmac = $1 and s.revoked_at is null and s.expires_at > now()`, [hmac(token)]);
  return p ?? null;
}

export async function signOut() {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (token) await (await db()).query(`update auth_sessions set revoked_at = now() where token_hmac = $1`, [hmac(token)]);
  jar.delete(SESSION_COOKIE);
  jar.delete(DEMO_COOKIE);
}

export async function isAdmin(p: Profile | null): Promise<boolean> {
  if (!p) return false;
  const allow = (process.env.ADMIN_EMAILS ?? "").split(",").map((e) => normalizeEmail(e)).filter(Boolean);
  return allow.includes(normalizeEmail(p.email));
}
