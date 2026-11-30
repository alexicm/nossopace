"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Activity, BadgeCheck, Building2, CalendarDays, Flag, LayoutDashboard, PanelLeftClose, PanelLeftOpen, ShieldCheck, Star, TriangleAlert, UserCog, Users, type LucideIcon } from "lucide-react";

export type NavCounts = Partial<Record<"pedidos" | "lgpd" | "assessorias" | "empresas" | "qualidade" | "marcas", number>>;

const GROUPS: { title: string; items: Array<{ href: string; label: string; icon: LucideIcon; count?: keyof NavCounts }> }[] = [
  { title: "geral", items: [{ href: "/admin", label: "Visão geral", icon: LayoutDashboard }] },
  { title: "pessoas", items: [
    { href: "/admin/corredores", label: "Corredores", icon: Users },
    { href: "/admin/pedidos", label: "Pedidos “é meu”", icon: BadgeCheck, count: "pedidos" },
    { href: "/admin/lgpd", label: "Pedidos de dados (LGPD)", icon: ShieldCheck, count: "lgpd" },
    { href: "/admin/assessorias", label: "Assessorias", icon: Flag, count: "assessorias" },
    { href: "/admin/empresas", label: "Empresas", icon: Building2, count: "empresas" },
  ] },
  { title: "corridas", items: [
    { href: "/admin/provas", label: "Provas do ano e do mês", icon: Star },
    { href: "/admin/corridas", label: "Corridas e resultados", icon: CalendarDays, count: "marcas" },
    { href: "/admin/qualidade", label: "Ranking e qualidade", icon: TriangleAlert, count: "qualidade" },
  ] },
  { title: "equipe", items: [
    { href: "/admin/equipe", label: "Equipe", icon: UserCog },
    { href: "/admin/atividades", label: "Atividades", icon: Activity },
  ] },
];
const KEY = "np-admin-nav";

/**
 * Menu do painel. Desktop: lateral, recolhível (só ícones), preferência guardada no navegador.
 * Celular: faixa horizontal com rolagem.
 */
export function AdminShell({ counts, ready, children }: { counts: NavCounts; ready: string[]; children: React.ReactNode }) {
  const path = usePathname();
  const [collapsed, setCollapsed] = useState(false);
  useEffect(() => { setCollapsed(localStorage.getItem(KEY) === "1"); }, []);
  const toggle = () => setCollapsed((c) => { localStorage.setItem(KEY, c ? "0" : "1"); return !c; });

  return (
    <div className="mx-auto flex max-w-[1600px] flex-col gap-6 px-[var(--margin)] py-6 lg:flex-row lg:gap-8 lg:py-8">
      <aside className={`shrink-0 transition-[width] duration-200 lg:sticky lg:top-20 lg:self-start ${collapsed ? "lg:w-12" : "lg:w-60"}`}>
        <nav aria-label="Painel" className="no-scrollbar -mx-[var(--margin)] overflow-x-auto px-[var(--margin)] lg:mx-0 lg:overflow-visible lg:px-0">
          <button type="button" onClick={toggle} aria-expanded={!collapsed} aria-label={collapsed ? "Abrir menu" : "Recolher menu"} title={collapsed ? "Abrir menu" : "Recolher menu"}
            className={`mb-3 hidden h-9 w-full items-center gap-2 rounded-lg text-sm text-black/60 hover:bg-black/[0.04] hover:text-black lg:flex ${collapsed ? "justify-center" : "px-3"}`}>
            {collapsed ? <PanelLeftOpen size={18} aria-hidden /> : <><PanelLeftClose size={18} aria-hidden /> recolher menu</>}
          </button>
          <div className="flex gap-1 whitespace-nowrap lg:flex-col lg:gap-4">
            {GROUPS.map((g) => (
              <div key={g.title} className="flex gap-1 lg:flex-col lg:gap-0.5">
                {!collapsed && <p className="hidden px-3 pb-1 text-[11px] font-medium uppercase tracking-wider text-black/60 lg:block">{g.title}</p>}
                {g.items.map((i) => {
                  const on = i.href === "/admin" ? path === "/admin" : path.startsWith(i.href);
                  const live = ready.includes(i.href);
                  const n = i.count ? counts[i.count] ?? 0 : 0;
                  const cls = `relative flex h-9 items-center gap-3 rounded-lg px-3 text-sm ${on ? "bg-white font-semibold text-black shadow-[0_0_0_1px_rgba(0,0,0,.08)]" : "text-black/70 hover:bg-black/[0.04] hover:text-black"} ${collapsed ? "lg:justify-center lg:px-0" : ""}`;
                  const inner = (
                    <>
                      <i.icon aria-hidden size={18} strokeWidth={on ? 2.2 : 1.8} className="shrink-0" />
                      <span className={collapsed ? "lg:sr-only" : "flex-1"}>{i.label}</span>
                      {live && n > 0 && (collapsed
                        ? <span className="absolute right-1 top-1 hidden size-2 rounded-full bg-red-500 lg:block" aria-hidden />
                        : <span className="rounded-md bg-black/[0.06] px-1.5 text-xs font-medium tabular-nums text-black/70">{n}</span>)}
                      {!live && !collapsed && <span className="shrink-0 text-[10px] uppercase text-black/60">breve</span>}
                    </>
                  );
                  return live
                    ? <Link key={i.href} href={i.href} aria-current={on ? "page" : undefined} title={collapsed ? i.label : undefined} className={cls}>{inner}</Link>
                    : <span key={i.href} className={`${cls} cursor-default text-black/60`}>{inner}</span>;
                })}
              </div>
            ))}
          </div>
        </nav>
      </aside>
      <main id="conteudo" className="min-w-0 flex-1 space-y-6">{children}</main>
    </div>
  );
}
