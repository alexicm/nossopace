import type { Metadata } from "next";
import { SIMULATED_DATA } from "@/lib/server/simulation";
import Link from "next/link";
import { notFound } from "next/navigation";
import { formatPace, formatRaceTime } from "@trb/shared";
import { DateBlock } from "@/features/ranking/DateBlock";
import { eventDetail, PREVIEW } from "@/features/ranking/data";

export const dynamic = "force-dynamic";
type SP = Record<string, string | undefined>;
const TONE: Record<string, string> = { "5K": "bg-acid", "10K": "bg-cobalt text-white", HALF_MARATHON: "bg-sun", MARATHON: "bg-pink" };
const CLASS: Record<string, string> = { OTHER_PARA: "PCD", UNKNOWN: "categoria a revisar", WHEELCHAIR: "cadeirante", VISUAL_IMPAIRMENT: "deficiência visual" };

export async function generateMetadata({ params }: { params: Promise<{ slug: string; ano: string }> }): Promise<Metadata> {
  const { slug, ano } = await params;
  const e = await eventDetail(slug, Number(ano));
  return e ? { title: `${e.event} ${e.year} · resultados`, robots: { index: !PREVIEW }, alternates: { canonical: `/ranking/provas/${slug}/${ano}` } } : { title: "Prova" };
}

export default async function ProvaPage({ params, searchParams }: { params: Promise<{ slug: string; ano: string }>; searchParams: Promise<SP> }) {
  const { slug, ano } = await params;
  const sp = await searchParams;
  const e = await eventDetail(slug, Number(ano));
  if (!e) notFound();
  const mod = e.modalities.find((m) => m.label === sp.m) ?? e.modalities[e.modalities.length - 1]!;
  const sex = sp.s === "M" ? "M" : "F";
  const q = (sp.q ?? "").trim().toLowerCase();
  const km = mod.std === "5K" ? 5 : mod.std === "10K" ? 10 : mod.std === "HALF_MARATHON" ? 21.0975 : mod.std === "MARATHON" ? 42.195 : null;
  const list = e.rows
    .filter((r) => r.distanceLabel === mod.label && r.sex === sex && r.finished)
    .filter((r) => !q || r.name.toLowerCase().includes(q) || (r.team ?? "").toLowerCase().includes(q))
    .sort((a, b) => (a.timeMs ?? Infinity) - (b.timeMs ?? Infinity));
  const leader = list[0]?.timeMs ?? null;
  const link = (patch: SP) => `?${new URLSearchParams(Object.entries({ ...sp, ...patch }).filter(([, v]) => v) as [string, string][]).toString()}#resultado`;

  return (
    <div className="pb-20">
      {(PREVIEW || SIMULATED_DATA) && <div className="bg-sun px-4 pb-2 pt-[calc(var(--header-h)+8px)] text-center font-mono text-xs uppercase">{SIMULATED_DATA ? "demonstração · nomes e tempos inventados" : "prévia local · dados ainda não publicados"}</div>}
      <section className={`grid-ed gap-y-6 ${PREVIEW || SIMULATED_DATA ? "pt-10" : "pt-[calc(var(--header-h)+48px)]"}`}>
        <Link href="/ranking" className="col-span-full font-mono text-xs uppercase underline">← nosso ranking</Link>
        <div className="col-span-full grid grid-cols-[auto_1fr] gap-6 border-2 border-black p-6">
          <DateBlock date={e.date} />
          <div>
            <h1 className="text-[clamp(1.8rem,4vw,3.2rem)] font-black italic lowercase leading-[0.95] tracking-[-0.03em]">{e.event} {e.year}.</h1>
            <p className="mt-2">{e.city ?? ""}{e.uf ? ` · ${e.uf}` : ""} · {e.rows.filter((r) => r.finished).length.toLocaleString("pt-BR")} chegadas · tempo marcado por {e.timing ?? "—"}</p>
            <div className="mt-3 flex flex-wrap gap-2">{e.modalities.map((m) => <Link key={m.label} href={link({ m: m.label })} className={`border border-black px-3 py-1 font-mono text-sm ${m.label === mod.label ? "bg-black text-white" : ""}`}><strong>{m.label}</strong> | {m.finishers.toLocaleString("pt-BR")}</Link>)}</div>
          </div>
        </div>
        <p className="col-span-full text-sm text-black/75">Resultados como a empresa que marcou o tempo publicou. Guardamos uma cópia de cada linha para conferência.</p>
      </section>

      <section aria-labelledby="mods" className="grid-ed mt-10 gap-y-4">
        <h2 id="mods" className="t-h2 col-span-full">resultados por distância.</h2>
        {e.modalities.map((m) => (
          <div key={m.label} className="col-span-full border-2 border-black md:col-span-4 lg:col-span-6 xl:col-span-3">
            <p className={`paper-cut px-4 py-2 text-center text-2xl font-black italic ${TONE[m.std ?? ""] ?? "bg-paper"}`}>{m.label}</p>
            <table className="w-full text-sm"><tbody className="t-num font-mono">
              <tr className="border-b border-black/10"><th className="px-3 py-2 text-left font-sans">melhor tempo</th><td className="py-2 text-right">F {formatRaceTime(m.F.best)}</td><td className="px-3 py-2 text-right">M {formatRaceTime(m.M.best)}</td></tr>
              <tr className="border-b border-black/10"><th className="px-3 py-2 text-left font-sans">tempo médio</th><td className="py-2 text-right">F {formatRaceTime(m.F.avg)}</td><td className="px-3 py-2 text-right">M {formatRaceTime(m.M.avg)}</td></tr>
              <tr className="border-b border-black/10"><th className="px-3 py-2 text-left font-sans">pessoas</th><td className="py-2 text-right">F {m.F.total}</td><td className="px-3 py-2 text-right">M {m.M.total}</td></tr>
              <tr><th className="px-3 py-2 text-left font-sans">chegadas</th><td colSpan={2} className="px-3 py-2 text-right">{m.finishers}</td></tr>
            </tbody></table>
            {m.otherClasses.length > 0 && <p className="border-t border-black/10 px-3 py-2 text-xs">outras categorias: {m.otherClasses.map(([c, n]) => `${CLASS[c] ?? c} ${n}`).join(" · ")}</p>}
          </div>
        ))}
        <p className="col-span-full text-xs text-black/75">F = feminino, M = masculino. Paralímpicos e cadeirantes são contados à parte.</p>
      </section>

      <section id="resultado" aria-labelledby="res" className="grid-ed mt-12 scroll-mt-24 gap-y-4">
        <div className={`paper-cut col-span-full flex items-center gap-4 px-5 py-4 ${TONE[mod.std ?? ""] ?? "bg-paper"}`}><h2 id="res" className="text-3xl font-black italic">resultado · {mod.label}</h2></div>
        <div className="col-span-full flex flex-wrap items-center justify-between gap-3">
          <div className="flex gap-2">{(["F", "M"] as const).map((x) => <Link key={x} href={link({ s: x })} aria-current={sex === x ? "true" : undefined} className={`h-11 px-4 py-2.5 font-black italic ${sex === x ? "bg-black text-white" : "border-2 border-black"}`}>{x === "F" ? "feminino" : "masculino"}</Link>)}</div>
          <form className="flex border-2 border-black"><input type="hidden" name="m" value={mod.label} /><input type="hidden" name="s" value={sex} /><label htmlFor="pq" className="sr-only">Pesquisar na listagem</label><input id="pq" name="q" defaultValue={sp.q ?? ""} placeholder="procure um nome ou equipe" className="h-11 min-w-0 px-3 outline-none" /><button className="bg-black px-4 text-sm font-bold text-white">filtrar</button></form>
        </div>
        <div className="relative col-span-full min-w-0 overflow-x-auto border-2 border-black">
          <table className="w-full min-w-[820px] text-left text-sm">
            <thead className="bg-black font-mono text-xs uppercase text-white"><tr><th className="px-3 py-3">posição</th><th className="px-3 py-3">idade</th><th className="px-3 py-3">nome</th><th className="px-3 py-3">equipe</th><th className="px-3 py-3 text-right" title="minutos por quilômetro">ritmo/km</th><th className="px-3 py-3 text-right">tempo</th><th className="px-3 py-3 text-right">atrás do 1º</th><th className="px-3 py-3"><span className="sr-only">ação</span></th></tr></thead>
            <tbody className="font-mono">
              {list.map((r) => (
                <tr key={r.id} className="border-b border-black/10">
                  <td className="t-num px-3 py-2.5">{r.overallRank ?? "—"}</td>
                  <td className="px-3 py-2.5 text-xs">{r.ageGroup ?? (r.category && /^geral/i.test(r.category) ? "geral" : r.category ?? "—")}{r.sportClass !== "OPEN" && <span className="ml-1 bg-sun px-1 font-sans text-[10px]">{CLASS[r.sportClass] ?? r.sportClass}</span>}</td>
                  <td className="px-3 py-2.5 font-sans font-bold">{r.name}<span className="block text-xs font-normal text-black/70">{r.city ?? ""}{r.uf ? ` · ${r.uf}` : ""}</span></td>
                  <td className="max-w-44 truncate px-3 py-2.5 font-sans text-xs">{r.team ?? "—"}</td>
                  <td className="t-num px-3 py-2.5 text-right">{km && r.timeMs ? formatPace(Math.round(r.timeMs / 1000 / km)) : "—"}</td>
                  <td className="t-num px-3 py-2.5 text-right font-bold">{formatRaceTime(r.timeMs)}</td>
                  <td className="t-num px-3 py-2.5 text-right text-black/70">{leader && r.timeMs && r.timeMs > leader ? `+${formatRaceTime(r.timeMs - leader)}` : ""}</td>
                  <td className="px-3 py-2.5 font-sans"><Link href={`/minha-conta/resultados?q=${encodeURIComponent(r.name)}`} className="whitespace-nowrap border border-black px-2 py-1 text-xs font-bold">é você?</Link></td>
                </tr>
              ))}
              {!list.length && <tr><td colSpan={8} className="p-6 font-sans">Ninguém com esse nome.</td></tr>}
            </tbody>
          </table>
        </div>
        <p className="col-span-full text-xs text-black/75">Não mostramos o número de peito: ele serve para provar que o tempo é seu.</p>
      </section>
    </div>
  );
}
