import Link from "next/link";
import type { Metadata } from "next";
import { Logo } from "@/components/ui/Logo";
import { requireStaff } from "@/features/admin/access";
import { AdminShell } from "@/features/admin/AdminNav";
import { queueCounts } from "@/features/admin/queries";
import { ROLE_LABEL } from "@/features/admin/roles";

export const metadata: Metadata = { title: { default: "Painel", template: "%s · Painel" }, robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

/** Módulos já entregues (o resto aparece como "em breve" no menu). */
const READY = ["/admin", "/admin/corredores", "/admin/pedidos", "/admin/lgpd", "/admin/assessorias", "/admin/empresas", "/admin/provas", "/admin/corridas", "/admin/qualidade", "/admin/equipe", "/admin/atividades"];

/** Painel de gestão: sóbrio, legível no celular, papel visível o tempo todo. */
export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const staff = await requireStaff();
  const counts = await queueCounts();
  return (
    <div className="min-h-[100svh] bg-[#F6F5F2] text-black">
      {staff.demo && (
        <div role="status" className="border-b border-amber-200 bg-amber-50 px-[var(--margin)] py-2 text-center text-xs text-amber-900">
          <strong className="font-semibold">Painel de exemplo</strong> · dados simulados · você pode olhar tudo, mas nada pode ser alterado
        </div>
      )}
      <header className="sticky top-0 z-40 border-b border-black/10 bg-white/90 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-[1600px] items-center justify-between gap-4 px-[var(--margin)]">
          <Link href="/admin" className="flex items-center gap-3"><Logo compact className="text-[16px]" /><span className="rounded-md bg-black/[0.05] px-2 py-0.5 text-xs font-medium text-black/60">painel</span></Link>
          <div className="flex items-center gap-3 text-sm">
            <span className="hidden text-right leading-tight md:block"><span className="block text-[13px] font-medium">{staff.demo ? "visitante" : staff.actor}</span><span className="text-[11px] text-black/60">{ROLE_LABEL[staff.role]}</span></span>
            <Link href="/" className="hidden rounded-lg px-3 py-1.5 text-black/70 hover:bg-black/[0.04] sm:inline">ver site</Link>
            <a href="/admin/sair" className="rounded-lg border border-black/15 px-3 py-1.5 font-medium hover:border-black/30">{staff.demo ? "sair do exemplo" : "sair"}</a>
          </div>
        </div>
      </header>
      <AdminShell counts={counts} ready={READY}>{children}</AdminShell>
    </div>
  );
}
