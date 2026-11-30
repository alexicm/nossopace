import Link from "next/link";
import { Postmark } from "@/features/identity/Postmark";

export interface HeaderStats { validated: number; pending: number; stamps: number; stampsTotal: number; documents: number }

/** Cabeçalho do perfil: foto, nome, registro, local e contadores reais. */
export function ProfileHeader({ name, photoUrl, registration, place, founder, entryYear, stats }: { name: string; photoUrl: string | null; registration: string; place: string | null; founder: number | null; entryYear: number; stats: HeaderStats }) {
  const items = [
    { n: stats.validated, l: "corridas conferidas" },
    { n: stats.pending, l: "em análise" },
    { n: `${stats.stamps}/${stats.stampsTotal}`, l: "medalhas" },
    { n: stats.documents, l: "documentos" },
  ];
  return (
    <section aria-labelledby="perfil-nome" className="grain grain-light relative overflow-hidden bg-cobalt text-white">
      <div aria-hidden className="pointer-events-none absolute -right-10 -top-6 w-[340px] opacity-90 sm:w-[420px]"><Postmark year={entryYear} city={place?.split(" · ")[0] ?? null} /></div>
      <div className="relative flex flex-col gap-6 p-6 sm:flex-row sm:items-end sm:p-8">
        <div className="paper-cut size-28 shrink-0 bg-paper p-1.5 shadow-[4px_6px_0_rgba(0,0,0,.3)] sm:size-36">
          {photoUrl ? <img src={photoUrl} alt="" className="h-full w-full object-cover grayscale contrast-125" /> : <div className="flex h-full w-full items-end bg-black p-2"><span className="text-6xl font-black italic leading-none text-acid">{name.slice(0, 1).toLowerCase()}</span></div>}
        </div>
        <div className="min-w-0">
          <p className="font-mono text-xs uppercase tracking-wider text-white">meu corre · carteirinha nº <span className="t-num">{registration}</span>{founder ? ` · fundador nº ${founder.toLocaleString("pt-BR")}` : ""}</p>
          <h1 id="perfil-nome" className="mt-2 text-[clamp(2.2rem,5vw,4rem)] font-black italic lowercase leading-[0.9] tracking-[-0.04em]">{name.toLowerCase()}.</h1>
          <p className="mt-2 font-serif text-lg">{place ?? "Brasil"}</p>
        </div>
        <Link href="/minha-conta/perfil" className="h-11 self-start border border-white/70 px-4 py-2.5 text-sm font-bold sm:ml-auto sm:self-end">editar</Link>
      </div>
      <dl className="relative grid grid-cols-2 border-t border-white/25 bg-cobalt-deep/60 sm:grid-cols-4">
        {items.map((i) => (
          <div key={i.l} className="border-r border-white/15 px-5 py-4 last:border-r-0">
            <dd className="t-num text-3xl font-black italic">{i.n}</dd>
            <dt className="font-mono text-[11px] uppercase text-white">{i.l}</dt>
          </div>
        ))}
      </dl>
    </section>
  );
}

export function ProfileTabs({ active }: { active: "resultados" | "conquistas" }) {
  const tabs = [
    { k: "resultados", l: "resultados", href: "/minha-conta" },
    { k: "conquistas", l: "minhas medalhas", href: "/minha-conta/conquistas" },
    { k: "agenda", l: "calendário", soon: true },
    { k: "desafios", l: "metas", soon: true },
  ];
  return (
    <nav aria-label="Seções do perfil" className="mt-6 grid grid-cols-2 gap-2 sm:grid-cols-4">
      {tabs.map((t) =>
        t.soon ? (
          <span key={t.k} className="flex min-h-14 flex-col items-center justify-center border border-dashed border-black/30 text-center text-sm font-bold text-black/60">{t.l}<span className="font-mono text-[10px] font-normal uppercase">em breve</span></span>
        ) : (
          <Link key={t.k} href={t.href!} aria-current={active === t.k ? "page" : undefined}
            className={`flex min-h-14 items-center justify-center text-sm font-black italic ${active === t.k ? "bg-black text-white shadow-[4px_4px_0_#B8F705]" : "border border-black"}`}>{t.l}</Link>
        ),
      )}
    </nav>
  );
}
