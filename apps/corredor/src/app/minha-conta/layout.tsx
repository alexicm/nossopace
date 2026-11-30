import Link from "next/link";
import type { Metadata } from "next";
import { BRAND } from "@/config/brand";
import { Logo } from "@/components/ui/Logo";
import { signOutAction } from "@/features/onboarding/actions";
import { AccountNav } from "@/features/profile/AccountNav";
import { cookies } from "next/headers";
import { DEMO_COOKIE, parseDemoToken } from "@/lib/server/demo";

export const metadata: Metadata = { title: "Minha conta", robots: { index: false } };

/** Área pessoal: uma carteira esportiva, não um painel administrativo. */
export default async function AccountLayout({ children }: { children: React.ReactNode }) {
  const jar = await cookies();
  const demo = !jar.get("rz_session")?.value && !!parseDemoToken(jar.get(DEMO_COOKIE)?.value);
  return (
    <div className="min-h-[100svh] bg-white text-black">
      {demo && (
        <div role="status" className="bg-black px-[var(--margin)] py-2 text-center font-mono text-xs uppercase tracking-wider text-white">
          <span className="mr-2 inline-block bg-acid px-1.5 text-black">demonstração</span>
          perfil simulado · nome, cpf e provas são fictícios · o cadastro real abre em {BRAND.launch}
        </div>
      )}
      <header className="grid-ed h-[var(--header-h)] items-center border-b border-black/10">
        <Link href="/" className="col-span-2" aria-label={`${BRAND.name}, página inicial`}><Logo className="text-[20px]" /></Link>
        <form action={signOutAction} className="col-span-2 justify-self-end md:col-start-7 lg:col-start-11 lg:col-span-2">
          <button className="min-h-12 px-2 text-sm font-medium">sair</button>
        </form>
      </header>
      <div className="grid-ed gap-y-8 py-8 lg:py-12">
        <AccountNav />
        <main id="conteudo" className="col-span-full lg:col-span-9 lg:col-start-4">{children}</main>
      </div>
    </div>
  );
}
