import Link from "next/link";

const TABS = [
  ["/admin/corridas", "corridas"], ["/admin/corridas/nova", "+ nova corrida"], ["/admin/corridas/importar", "importar resultados"],
  ["/admin/corridas/importacoes", "importações"], ["/admin/corridas/guia", "guia 2026"], ["/admin/corridas/fontes", "fontes de dados"],
] as const;

export function RacesNav({ current }: { current: string }) {
  return (
    <nav aria-label="Corridas e resultados" className="no-scrollbar -mx-[var(--margin)] flex gap-2 overflow-x-auto px-[var(--margin)] lg:mx-0 lg:flex-wrap lg:px-0">
      {TABS.map(([href, label]) => (
        <Link key={href} href={href} aria-current={current === href ? "page" : undefined}
          className={`flex h-11 shrink-0 items-center px-4 text-sm font-bold ${current === href ? "bg-black text-white" : "border-2 border-black bg-white"}`}>{label}</Link>
      ))}
    </nav>
  );
}

export function ReadOnlyNote({ demo, allowed }: { demo: boolean; allowed: boolean }) {
  if (allowed) return null;
  return <p className="bg-sun p-3 text-sm font-bold">{demo ? "Painel de exemplo: nada pode ser alterado." : "Seu papel só permite ver."}</p>;
}
