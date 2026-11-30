import Link from "next/link";

const TABS = [
  ["/admin/corridas", "corridas"], ["/admin/corridas/nova", "+ nova corrida"], ["/admin/corridas/marcas", "marcas informadas"], ["/admin/corridas/importar", "importar resultados"],
  ["/admin/corridas/importacoes", "importações"], ["/admin/corridas/guia", "guia 2026"], ["/admin/corridas/fontes", "fontes de dados"],
] as const;

export function RacesNav({ current }: { current: string }) {
  return (
    <nav aria-label="Corridas e resultados" className="no-scrollbar -mx-[var(--margin)] flex gap-2 overflow-x-auto px-[var(--margin)] lg:mx-0 lg:flex-wrap lg:px-0">
      {TABS.map(([href, label]) => (
        <Link key={href} href={href} aria-current={current === href ? "page" : undefined}
          className={`flex h-11 shrink-0 items-center px-4 text-sm font-bold ${current === href ? "rounded-lg bg-black text-white" : "rounded-xl border border-black/10 bg-white"}`}>{label}</Link>
      ))}
    </nav>
  );
}

export function ReadOnlyNote({ demo, allowed }: { demo: boolean; allowed: boolean }) {
  if (allowed) return null;
  return <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900">{demo ? "Painel de exemplo: nada pode ser alterado." : "Seu papel só permite ver."}</p>;
}
