import type { Metadata } from "next";
import { currentProfile } from "@/lib/server/auth";
import { loadIdentity } from "@/features/onboarding/service";
import { Onboarding } from "@/features/onboarding/Onboarding";
import { db } from "@/lib/server/db";
import { redirect } from "next/navigation";
import { SIGNUP_OPEN } from "@/lib/server/launch";
import { PreLaunch } from "@/components/sections/PreLaunch";

export const metadata: Metadata = { title: "Faça sua carteirinha", robots: { index: false } };
export const dynamic = "force-dynamic";

export default async function Cadastro() {
  if (!SIGNUP_OPEN) return <PreLaunch />;
  const p = await currentProfile();
  if (p?.status === "ACTIVE") redirect("/minha-conta");
  const issued = p?.athlete_id && p.status === "ACTIVE" ? await loadIdentity(p.athlete_id) : null;
  const hasPhoto = p?.athlete_id ? ((await (await db()).query<{ n: number }>(`select count(*)::int n from athlete_photos where athlete_id=$1 and is_current`, [p.athlete_id]))[0]?.n ?? 0) > 0 : false;
  return <Onboarding initial={{ signedIn: !!p, step: p?.onboarding_step ?? 1, fullName: p?.full_name ?? null, issued, hasPhoto }} />;
}
