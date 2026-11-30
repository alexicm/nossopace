"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Soon } from "@/components/ui/Tag";

const ITEMS: Array<{ href: string; label: string; soon?: boolean }> = [
  { href: "/minha-conta", label: "Meu Corre" },
  { href: "/minha-conta/identidade", label: "Meu Pace ID" },
  { href: "/minha-conta/perfil", label: "Dados e privacidade" },
  { href: "/minha-conta/arquivos", label: "Minha História" },
  { href: "/minha-conta/resultados", label: "Encontrar resultados" },
  { href: "/minha-conta/conquistas", label: "Meu Percurso" },
  { href: "#", label: "Nosso Circuito", soon: true },
  { href: "#", label: "Nosso Apoio", soon: true },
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
                <span className="flex min-h-12 items-center gap-2 px-3 text-sm text-black/60 lg:px-0">{i.label} <Soon /></span>
              ) : (
                <Link href={i.href} aria-current={on ? "page" : undefined} className={`flex min-h-12 items-center px-3 text-sm font-bold lg:px-0 lg:text-base ${on ? "bg-black text-white lg:bg-transparent lg:text-black lg:underline lg:decoration-acid lg:decoration-4 lg:underline-offset-8" : ""}`}>{i.label}</Link>
              )}
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
