"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Soon } from "@/components/ui/Tag";
import { CalendarDays, FolderOpen, House, IdCard, Lock, Medal, Search, type LucideIcon } from "lucide-react";

// Nome simples + desenho. O nome de marca (Meu Corre, Meu Pace ID…) aparece dentro de cada página.
const ITEMS: Array<{ href: string; label: string; icon: LucideIcon; soon?: boolean }> = [
  { href: "/minha-conta", label: "Início", icon: House },
  { href: "/minha-conta/identidade", label: "Minha carteirinha", icon: IdCard },
  { href: "/minha-conta/resultados", label: "Achar minhas corridas", icon: Search },
  { href: "/minha-conta/conquistas", label: "Minhas medalhas", icon: Medal },
  { href: "/minha-conta/arquivos", label: "Meus documentos", icon: FolderOpen },
  { href: "/minha-conta/perfil", label: "Meus dados", icon: Lock },
  { href: "#", label: "Calendário", icon: CalendarDays, soon: true },
];

export function AccountNav() {
  const path = usePathname();
  return (
    <nav aria-label="Área pessoal" className="no-scrollbar col-span-full -mx-[var(--margin)] overflow-x-auto px-[var(--margin)] lg:col-span-3 lg:mx-0 lg:px-0">
      <ul className="flex gap-1 whitespace-nowrap lg:flex-col lg:gap-0">
        {ITEMS.map((i) => {
          const on = path === i.href;
          return (
            <li key={i.label} className="lg:border-b lg:border-black/10">
              {i.soon ? (
                <span className="flex min-h-12 items-center gap-2 px-3 text-sm text-black/60 lg:px-0"><i.icon aria-hidden size={20} />{i.label} <Soon /></span>
              ) : (
                <Link href={i.href} aria-current={on ? "page" : undefined} className={`flex min-h-12 items-center gap-3 px-3 text-sm font-bold lg:px-0 lg:text-base ${on ? "bg-black text-white lg:bg-transparent lg:text-black lg:underline lg:decoration-acid lg:decoration-4 lg:underline-offset-8" : ""}`}><i.icon aria-hidden size={22} strokeWidth={2} className="shrink-0" />{i.label}</Link>
              )}
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
