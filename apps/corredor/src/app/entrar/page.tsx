import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { currentProfile } from "@/lib/server/auth";
import { SignIn } from "@/features/auth/SignIn";
import { SIGNUP_OPEN } from "@/lib/server/launch";
import { PreLaunch } from "@/components/sections/PreLaunch";

export const metadata: Metadata = { title: "Entrar", robots: { index: false } };
export const dynamic = "force-dynamic";

export default async function Entrar() {
  if (!SIGNUP_OPEN) return <PreLaunch title="o acesso abre em breve." />;
  const p = await currentProfile();
  if (p) redirect(p.status === "ACTIVE" ? "/minha-conta" : "/cadastro");
  return <SignIn />;
}
