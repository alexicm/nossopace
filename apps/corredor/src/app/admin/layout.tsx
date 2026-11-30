import Link from "next/link";
import type { Metadata } from "next";
import { Logo } from "@/components/ui/Logo";
import { requireStaff } from "@/features/admin/access";
import { AdminNav } from "@/features/admin/AdminNav";
import { queueCounts } from "@/features/admin/queries";
import { ROLE_LABEL } from "@/features/admin/roles";

export const metadata: Metadata = { title: { default: "Painel", template: "%s · Painel" }, robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

/** Módulos já entregues (o resto aparece como "em breve" no menu). */
const READY = ["/admin", "/admin/corredores", "/admin/pedidos", "/admin/lgpd", "/admin/assessorias", "/admin/empresas", "/admin/corridas", "/admin/qualidade", "/admin/equipe", "/admin/atividades"];

/** Painel de gestão: sóbrio, legível no celular, papel visível o tempo todo. */
export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const staff = await requireStaff();
  const counts = await queueCounts();
  return (
    <div className="min-h-[100svh] bg-offwhite text-black">
      {staff.demo && (
        <div role="status" className="bg-black px-[var(--margin)] py-2 text-center font-mono text-xs uppercase tracking-wider text-white">
          <span className="mr-2 inline-block bg-acid px-1.5 text-black">painel de exemplo</span>
          dados simulados · você pode olhar tudo, mas nada pode ser alterado
        </div>
      )}
      <header className="grid-ed h-[var(--header-h)] items-center border-b border-black/15 bg-white">
        <Link href="/admin" className="col-span-2 flex items-center gap-3">
          <Logo compact className="text-[18px]" /><span className="hidden font-mono text-xs uppercase sm:inline">painel</span>
        </Link>
        <div className="col-span-2 col-start-3 flex items-center justify-end gap-3 text-sm md:col-span-4 md:col-start-5 lg:col-span-6 lg:col-start-7">
          <span className="hidden text-right leading-tight md:block"><span className="block font-bold">{staff.demo ? "visitante" : staff.actor}</span><span className="font-mono text-[11px] uppercase text-black/70">{ROLE_LABEL[staff.role]}</span></span>
          <Link href="/" className="hidden underline sm:inline">ver site</Link>
          <a href="/admin/sair" className="border border-black px-3 py-1.5 font-bold">{staff.demo ? "sair do exemplo" : "sair"}</a>
        </div>
      </header>
      <div className="grid-ed gap-y-6 py-6 lg:py-8">
        <aside className="col-span-full lg:col-span-3"><AdminNav counts={counts} ready={READY} /></aside>
        <main id="conteudo" className="col-span-full min-w-0 space-y-8 lg:col-span-9">{children}</main>
      </div>
    </div>
  );
}
