"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Activity, BadgeCheck, Building2, CalendarDays, Flag, LayoutDashboard, ShieldCheck, TriangleAlert, UserCog, Users, type LucideIcon } from "lucide-react";

export type NavCounts = Partial<Record<"pedidos" | "lgpd" | "assessorias" | "empresas" | "qualidade", number>>;

const ITEMS: Array<{ href: string; label: string; icon: LucideIcon; count?: keyof NavCounts; soon?: boolean }> = [
  { href: "/admin", label: "Visão geral", icon: LayoutDashboard },
  { href: "/admin/corredores", label: "Corredores", icon: Users, soon: true },
  { href: "/admin/pedidos", label: "Pedidos “é meu”", icon: BadgeCheck, count: "pedidos", soon: true },
  { href: "/admin/lgpd", label: "Pedidos de dados (LGPD)", icon: ShieldCheck, count: "lgpd", soon: true },
  { href: "/admin/assessorias", label: "Assessorias", icon: Flag, count: "assessorias", soon: true },
  { href: "/admin/empresas", label: "Empresas", icon: Building2, count: "empresas", soon: true },
  { href: "/admin/corridas", label: "Corridas e resultados", icon: CalendarDays, soon: true },
  { href: "/admin/qualidade", label: "Ranking e qualidade", icon: TriangleAlert, count: "qualidade", soon: true },
  { href: "/admin/equipe", label: "Equipe", icon: UserCog, soon: true },
  { href: "/admin/atividades", label: "Atividades", icon: Activity, soon: true },
];

export function AdminNav({ counts, ready }: { counts: NavCounts; ready: string[] }) {
  const path = usePathname();
  return (
    <nav aria-label="Painel" className="no-scrollbar -mx-[var(--margin)] overflow-x-auto px-[var(--margin)] lg:mx-0 lg:px-0">
      <ul className="flex gap-1 whitespace-nowrap lg:flex-col lg:gap-0.5">
        {ITEMS.map((i) => {
          const on = i.href === "/admin" ? path === "/admin" : path.startsWith(i.href);
          const live = !i.soon || ready.includes(i.href);
          const n = i.count ? counts[i.count] ?? 0 : 0;
          const inner = (
            <>
              <i.icon aria-hidden size={20} strokeWidth={2} className="shrink-0" />
              <span className="flex-1">{i.label}</span>
              {live && n > 0 && <span className="t-num min-w-6 bg-pink px-1.5 text-center font-mono text-xs font-bold text-black">{n}</span>}
              {!live && <span className="font-mono text-[10px] uppercase">em breve</span>}
            </>
          );
          return (
            <li key={i.href}>
              {live ? (
                <Link href={i.href} aria-current={on ? "page" : undefined} className={`flex min-h-11 items-center gap-3 px-3 text-sm font-bold ${on ? "bg-black text-white" : "hover:bg-black/5"}`}>{inner}</Link>
              ) : (
                <span className="flex min-h-11 items-center gap-3 px-3 text-sm text-black/75">{inner}</span>
              )}
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
