import type { Metadata } from "next";
import Link from "next/link";
import { formatPace, formatRaceTime } from "@trb/shared";
import { approvedClubsByTeamKey } from "@/features/clubs/service";
import { ClubSeal } from "@/features/clubs/Levels";
import { RankingSearch } from "@/features/ranking/SearchRunner";
import { SIMULATED_DATA } from "@/lib/server/simulation";
import { RunzStars, Strip } from "@/components/paper/Paper";
import { CompareTime } from "@/features/ranking/CompareTime";
import { DateBlock } from "@/features/ranking/DateBlock";
import {
  coverage, distanceBySlug, distanceStats, DISTANCES, events, nationalRanking, PREVIEW, searchAll, seasonPanel, teamRankings, top100Events, type DistanceDef,
} from "@/features/ranking/data";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Nosso Ranking · ranking brasileiro de corrida de rua",
  description: "O ranking da corrida de rua do Brasil: 5 km, 10 km, meia e maratona. Procure seu nome e compare seu tempo.",
  alternates: { canonical: "/ranking" },
};

type SP = Record<string, string | undefined>;
const TONE: Record<DistanceDef["tone"], string> = { acid: "bg-acid text-black", cobalt: "bg-cobalt text-white", sun: "bg-sun text-black", pink: "bg-pink text-black" };
const REASONS: Record<string, string> = {
  classe_desconhecida: "categoria não informada (fica fora até revisar)",
  "classe:OTHER_PARA": "classe paralímpica (tem ranking próprio)",
  "classe:WHEELCHAIR": "cadeirante (tem ranking próprio)",
  "classe:UNKNOWN": "categoria não informada",
  sem_tempo: "sem tempo",
  sexo_desconhecido: "sem feminino/masculino informado",
  "regra:TIME_INVALID": "tempo estranho, em revisão",
  "regra:TIME_FASTER_THAN_WORLD_BEST": "mais rápido que o recorde mundial, em revisão",
  nao_e_melhor_marca_do_atleta: "não é o melhor tempo da pessoa",
  "status:DNF": "não concluiu",
  "status:DSQ": "desclassificado",
};

function href(sp: SP, patch: SP) {
  const p = new URLSearchParams(Object.entries({ ...sp, ...patch }).filter(([, v]) => v) as [string, string][]);
  return `/ranking?${p.toString()}#ranking`;
}

export default async function RankingPage({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const def = distanceBySlug(sp.d);
  const sex = sp.s === "F" ? "F" : "M";
  const year = sp.ano ? Number(sp.ano) : null;
  const cls = sp.cls === "para" ? "PARA" : "OPEN";
  const limit = Math.min(Number(sp.n) || 50, 1000);
  const [cov, panel, stats, rk, top, teams, evs, found] = await Promise.all([
    coverage(), seasonPanel(year), distanceStats(def, year),
    nationalRanking({ def, sex, age: sp.fe ?? null, uf: sp.uf ?? null, team: sp.eq ?? null, year, cls }),
    top100Events(def, sex, year), teamRankings(def, sex, year), events(), sp.q ? searchAll(sp.q) : Promise.resolve(null),
  ]);
  const clubs = await approvedClubsByTeamKey();
  const s = stats[sex];
  const BANNER = PREVIEW || SIMULATED_DATA;

  return (
    <div>
      {BANNER && (
        <div className="bg-sun px-4 pb-2 pt-[calc(var(--header-h)+8px)] text-center font-mono text-xs uppercase text-black">
          {SIMULATED_DATA ? "demonstração · os nomes e tempos são inventados, só para mostrar como o ranking funciona" : "prévia local · dados ainda não publicados (fonte em autorização) · nada aqui está público"}
        </div>
      )}

      {/* 1 · Abertura + busca */}
      <section data-theme="dark" aria-labelledby="rk-title" className={`grain relative overflow-hidden bg-cobalt text-white ${BANNER ? "pt-12" : "pt-[calc(var(--header-h)+56px)]"} pb-14`}>
        <div className="grid-ed relative z-10 gap-y-8">
          <div className="col-span-full lg:col-span-8">
            <p className="font-mono text-xs uppercase tracking-wider">nosso ranking · o ranking da corrida de rua do brasil · {year ?? "todos os anos"}</p>
            <h1 id="rk-title" className="mt-4 flex flex-wrap gap-x-[0.12em] gap-y-[0.06em] text-[clamp(3rem,8vw,7.5rem)] font-black italic lowercase leading-[0.85] tracking-[-0.05em] text-black">
              {["seu tempo", "tem valor.", "nosso ranking."].map((w, i) => (
                <span key={w} className={`paper-cut inline-block px-[0.12em] pb-[0.08em] shadow-[4px_6px_0_rgba(0,0,0,.25)] ${["bg-paper", "bg-sun", "bg-white"][i]}`} style={{ transform: `rotate(${[-2, 1.5, -1][i]}deg)` }}>{w}</span>
              ))}
            </h1>
          </div>
          <RankingSearch defaultValue={sp.q ?? ""} total={cov.finished} events={cov.events} />
          <dl className="col-span-full grid grid-cols-2 gap-px bg-white/25 sm:grid-cols-4 lg:col-span-10">
            {[
              [cov.finished.toLocaleString("pt-BR"), "chegadas registradas"],
              [cov.events.toLocaleString("pt-BR"), cov.events === 1 ? "corrida" : "corridas"],
              [cov.eligible.toLocaleString("pt-BR"), "tempos no ranking"],
              [cov.lastDate ? new Date(cov.lastDate + "T12:00").toLocaleDateString("pt-BR") : "—", "corrida mais recente"],
            ].map(([n, l]) => (
              <div key={l} className="flex flex-col-reverse bg-cobalt-deep/70 px-5 py-4"><dt className="font-mono text-[11px] uppercase">{l}</dt><dd className="t-num text-3xl font-black italic">{n}</dd></div>
            ))}
          </dl>
          <p className="col-span-full max-w-3xl font-serif text-lg lg:col-span-8">
            Ainda não temos todas as corridas do Brasil. Por isso, cada ranking mostra de quais corridas vieram os tempos.
          </p>
        </div>
        <RunzStars className="absolute bottom-10 right-[6%] hidden w-24 md:block" color="#B8F705" />
      </section>

      {/* Busca */}
      {found && (
        <section aria-labelledby="busca-res" className="grid-ed gap-y-4 bg-paper py-12">
          <h2 id="busca-res" className="t-h2 col-span-full scroll-mt-28">resultados para “{sp.q}”.</h2>
          <p className="col-span-full text-sm text-black/75">Nomes iguais podem ser pessoas diferentes. Cada linha é uma chegada. Para juntar as suas, entre na sua área e diga “essa corrida é minha”.</p>
          <ul className="col-span-full divide-y divide-black/10 border-y border-black/10 bg-white">
            {found.events.map((e) => <li key={e.slug + e.year} className="p-4"><Link href={`/ranking/provas/${e.slug}/${e.year}`} className="font-black italic underline">{e.event} {e.year}</Link> <span className="text-sm text-black/70">· corrida · {e.finishers} chegadas</span></li>)}
            {found.athletes.map((r) => (
              <li key={r.id} className="grid grid-cols-[1fr_auto] items-center gap-3 p-4">
                <div><p className="font-bold">{r.name} <span className="font-normal text-black/70">· {r.city ?? ""}{r.uf ? ` · ${r.uf}` : ""}</span></p><p className="text-sm">{r.event} {r.year} · {r.distanceLabel} · {r.category ?? ""}</p></div>
                <span className="t-num font-black italic">{formatRaceTime(r.timeMs)}</span>
              </li>
            ))}
            {!found.athletes.length && !found.events.length && <li className="p-4 text-black/70">Não achamos nada com esse nome. Tente só o primeiro e o último nome.</li>}
          </ul>
          <Link href="/minha-conta/resultados" className="col-span-full justify-self-start"><Strip tone="sun" rotate={-1.5}>é você? guarde esse tempo na sua carteirinha →</Strip></Link>
        </section>
      )}

      {/* 2 · Panorama */}
      <section aria-labelledby="panorama" className="grain grain-light bg-paper py-16">
        <div className="grid-ed gap-y-8">
          <div className="col-span-full flex flex-wrap items-end justify-between gap-4">
            <div><p className="t-label">brasil em números</p><h2 id="panorama" className="t-h1 mt-2">a corrida em números.</h2></div>
            <nav aria-label="Temporada" className="flex flex-wrap gap-2">
              <Link href={href(sp, { ano: undefined })} aria-current={!year ? "true" : undefined} className={`h-11 px-4 py-2.5 font-mono text-sm ${!year ? "bg-black text-white" : "border border-black"}`}>todos os anos</Link>
              {panel.years.map((y) => <Link key={y} href={href(sp, { ano: String(y) })} aria-current={year === y ? "true" : undefined} className={`h-11 px-4 py-2.5 font-mono text-sm ${year === y ? "bg-black text-white" : "border border-black"}`}>{y}</Link>)}
            </nav>
          </div>
          <dl className="col-span-full grid gap-px border-y-2 border-black bg-black/15 md:grid-cols-3">
            <div className="bg-paper py-6 md:pr-6"><dt className="font-bold">chegadas</dt><dd className="t-num mt-2 text-6xl font-black italic">{panel.participations.toLocaleString("pt-BR")}</dd><dd className="mt-2 text-sm text-black/75">cada vez que alguém cruzou a linha de chegada.</dd></div>
            <div className="bg-paper py-6 md:px-6"><dt className="font-bold">corridas</dt><dd className="t-num mt-2 text-6xl font-black italic">{panel.events.toLocaleString("pt-BR")}</dd><dd className="mt-2 text-sm text-black/75">cada corrida conta uma vez.</dd></div>
            <div className="bg-paper py-6 md:pl-6"><dt className="font-bold">distância mais corrida</dt><dd className="t-num mt-2 text-6xl font-black italic">{panel.leader?.label ?? "—"}</dd><dd className="mt-2 text-sm text-black/75">{panel.leader ? `${panel.leader.pct.toLocaleString("pt-BR")}% das chegadas.` : ""}</dd></div>
          </dl>
        </div>
      </section>

      {/* 3 · Explore por distância */}
      <section aria-labelledby="explore" className="bg-white py-16">
        <div className="grid-ed gap-y-8">
          <div className="col-span-full flex flex-wrap items-end justify-between gap-4">
            <div><p className="t-label">tempos</p><h2 id="explore" className="t-h1 mt-2">escolha a distância.</h2></div>
            <a href="#comparar" className="font-bold underline decoration-acid decoration-4 underline-offset-4">comparar meu tempo ↓</a>
          </div>
          <nav aria-label="Distância" className="col-span-full flex flex-wrap gap-2">
            {DISTANCES.map((d) => (
              <Link key={d.slug} href={href(sp, { d: d.slug, fe: undefined, eq: undefined })} aria-current={d.slug === def.slug ? "true" : undefined}
                className={`paper-cut min-w-20 px-5 py-3 text-center text-2xl font-black italic ${d.slug === def.slug ? `${TONE[d.tone]} shadow-[4px_4px_0_#000]` : "border-2 border-black"}`}>{d.short}</Link>
            ))}
            {["15K", "30K"].map((x) => <span key={x} className="min-w-20 border-2 border-dashed border-black/40 px-5 py-2 text-center text-2xl font-black italic text-black/70">{x}<span className="block font-mono text-[10px] font-normal not-italic uppercase">sem dados</span></span>)}
          </nav>
          <div className="col-span-full grid gap-8 border-2 border-black p-6 lg:grid-cols-[1fr_2fr]">
            <div>
              <p className="font-mono text-xs uppercase">{year ? `ano ${year}` : "todos os anos"}</p>
              <p className="text-[clamp(5rem,12vw,9rem)] font-black italic leading-none tracking-[-0.05em]">{def.short}</p>
              <p className="mt-2"><strong className="t-num">{stats.total.toLocaleString("pt-BR")}</strong> chegadas · <strong className="t-num">{stats.events}</strong> {stats.events === 1 ? "corrida" : "corridas"}</p>
              <p className="mt-4 font-bold">ver ranking: <Link href={href(sp, { s: "F" })} className="underline">feminino →</Link> <Link href={href(sp, { s: "M" })} className="ml-2 underline">masculino →</Link></p>
            </div>
            <table className="w-full text-left">
              <caption className="sr-only">Indicadores de {def.label} por sexo</caption>
              <thead className="font-mono text-xs uppercase"><tr className="border-b-2 border-black"><th className="py-2">números</th><th className="py-2 text-right">feminino</th><th className="py-2 text-right">masculino</th></tr></thead>
              <tbody className="t-num">
                {[
                  ["chegadas", stats.F.participations.toLocaleString("pt-BR"), stats.M.participations.toLocaleString("pt-BR")],
                  ["melhor tempo", formatRaceTime(stats.F.best), formatRaceTime(stats.M.best)],
                  ["tempo médio", formatRaceTime(stats.F.avg), formatRaceTime(stats.M.avg)],
                  ["tempo do meio (metade foi mais rápida)", formatRaceTime(stats.F.median), formatRaceTime(stats.M.median)],
                  ["os 10% mais rápidos fizeram até", formatRaceTime(stats.F.p10), formatRaceTime(stats.M.p10)],
                  ...def.sub.map((lim, i) => [`quantos fizeram menos de ${formatRaceTime(lim)}`, pct(stats.F.sub[i]!.pct), pct(stats.M.sub[i]!.pct)]),
                ].map(([l, f, m]) => (
                  <tr key={l} className="border-b border-black/10"><th scope="row" className="py-2.5 font-sans font-medium">{l}</th><td className="py-2.5 text-right">{f}</td><td className="py-2.5 text-right">{m}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="col-span-full text-sm text-black/75">Contamos só quem terminou a corrida. Paralímpicos e cadeirantes têm ranking próprio. Ao todo: {stats.F.n + stats.M.n} tempos.</p>
        </div>
      </section>

      {/* 4 · Ranking */}
      <section id="ranking" aria-labelledby="rk-h" className="grain grain-light scroll-mt-24 bg-paper py-16">
        <div className="grid-ed gap-y-6">
          <div className="col-span-full flex flex-wrap items-end justify-between gap-4">
            <div><p className="t-label">ranking · {def.label} · {sex === "F" ? "feminino" : "masculino"}{cls === "PARA" ? " · paralímpico" : ""}</p><h2 id="rk-h" className="t-h1 mt-2">quem foi mais rápido.</h2></div>
            <div className="flex flex-wrap gap-2">
              {(["F", "M"] as const).map((x) => <Link key={x} href={href(sp, { s: x, fe: undefined })} aria-current={sex === x ? "true" : undefined} className={`h-12 px-5 py-3 font-black italic ${sex === x ? "bg-black text-white" : "border-2 border-black"}`}>{x === "F" ? "feminino" : "masculino"}</Link>)}
              {(["OPEN", "PARA"] as const).map((x) => <Link key={x} href={href(sp, { cls: x === "PARA" ? "para" : undefined })} aria-current={cls === x ? "true" : undefined} className={`h-12 px-5 py-3 font-black italic ${cls === x ? "bg-cobalt text-white" : "border-2 border-black"}`}>{x === "OPEN" ? "geral" : "paralímpico"}</Link>)}
            </div>
          </div>
          {/* Filtros por GET: a URL guarda o recorte e pode ser compartilhada */}
          <form action="/ranking#ranking" className="col-span-full grid grid-cols-2 gap-3 border-2 border-black bg-white p-4 md:grid-cols-5 md:items-end">
            {["d", "s", "cls", "ano"].map((k) => sp[k] && <input key={k} type="hidden" name={k} value={sp[k]} />)}
            <label><span className="t-label">idade</span><select name="fe" defaultValue={sp.fe ?? ""} className="mt-1 h-11 w-full border-b-2 border-black bg-transparent"><option value="">todas</option>{rk.options.ages.map((a) => <option key={a} value={a}>{a}</option>)}</select></label>
            <label><span className="t-label">estado</span><select name="uf" defaultValue={sp.uf ?? ""} className="mt-1 h-11 w-full border-b-2 border-black bg-transparent"><option value="">todos</option>{rk.options.ufs.map((u) => <option key={u} value={u}>{u}</option>)}</select></label>
            <label className="col-span-2"><span className="t-label">equipe ou assessoria</span><select name="eq" defaultValue={sp.eq ?? ""} className="mt-1 h-11 w-full border-b-2 border-black bg-transparent"><option value="">todas</option>{rk.options.teams.map((t) => <option key={t.key} value={t.key}>{t.name} ({t.count})</option>)}</select></label>
            <button className="col-span-2 h-11 bg-black font-black text-white md:col-span-1">filtrar</button>
          </form>

          <div className="col-span-full grid min-w-0 gap-8 xl:grid-cols-[1fr_300px]">
            <div className="relative min-w-0 overflow-x-auto border-2 border-black bg-white">
              {rk.entries.length === 0 ? (
                <p className="p-8 font-serif text-lg">Ninguém com esse filtro ainda. {cls === "PARA" ? "Ainda temos poucos resultados paralímpicos." : "Tente tirar um filtro."}</p>
              ) : (
                <table className="w-full min-w-[760px] text-left text-sm">
                  <caption className="sr-only">Ranking {def.label} {sex === "F" ? "feminino" : "masculino"}</caption>
                  <thead className="bg-black font-mono text-xs uppercase text-white"><tr><th className="px-3 py-3">#</th><th className="px-3 py-3">corredor</th><th className="px-3 py-3">idade</th><th className="px-3 py-3">equipe</th><th className="px-3 py-3 text-right" title="minutos por quilômetro">ritmo/km</th><th className="px-3 py-3 text-right">tempo</th><th className="px-3 py-3 text-right">atrás do 1º</th><th className="px-3 py-3">corrida</th></tr></thead>
                  <tbody>
                    {rk.entries.slice(0, limit).map((e) => (
                      <tr key={e.resultId} className={`border-b border-black/10 ${e.position <= 3 ? "bg-sun/25" : ""}`}>
                        <td className="t-num px-3 py-3 text-lg font-black italic">{e.position}{e.tied ? "=" : ""}</td>
                        <td className="px-3 py-3"><span className="block max-w-56 truncate font-bold">{e.row.name}</span><span className="text-xs text-black/70">{e.row.city ?? ""}{e.row.uf ? ` · ${e.row.uf}` : ""}</span></td>
                        <td className="px-3 py-3 font-mono text-xs">{faixa(e.row.ageGroup, e.row.category)}</td>
                        <td className="max-w-40 truncate px-3 py-3 text-xs">{e.row.team ?? "—"}</td>
                        <td className="t-num px-3 py-3 text-right font-mono text-xs">{formatPace(paceOf(e.timeMs, def))}</td>
                        <td className="t-num px-3 py-3 text-right text-base font-black italic">{formatRaceTime(e.timeMs)}{e.timeBasis === "reported" && <abbr title="Tempo como foi publicado pela corrida" className="ml-1 align-super text-[10px] not-italic text-pink no-underline">pub</abbr>}</td>
                        <td className="t-num px-3 py-3 text-right font-mono text-xs text-black/70">{e.gap ? `+${formatRaceTime(e.gap)}` : ""}</td>
                        <td className="max-w-56 px-3 py-3 text-xs"><Link href={`/ranking/provas/${e.row.eventSlug}/${e.row.year}`} className="block truncate underline">{e.row.event}</Link><span className="text-black/70">{e.row.date ? new Date(e.row.date + "T12:00").toLocaleDateString("pt-BR") : ""}{e.row.course === "CERTIFIED" ? " · percurso medido" : ""}</span></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
              <p className="border-t border-black/10 px-3 py-2 text-xs text-black/70">“Percurso medido” = distância conferida oficialmente. Por enquanto, corridas sem essa medição também contam.</p>
              {rk.entries.length > limit && <div className="p-4 text-center"><Link href={href(sp, { n: String(limit + 100) })} className="font-bold underline">ver mais 100 ({rk.entries.length} ao todo)</Link></div>}
            </div>
            <aside className="space-y-6 text-sm">
              <div className="border-2 border-black bg-white p-4">
                <p className="t-label">conferência do ranking</p>
                <p className="t-num mt-2 font-mono text-xs break-all">regra {rk.snap.ruleId} v{rk.snap.ruleVersion}<br />dados {rk.snap.datasetHash.slice(0, 16)}<br />saída {rk.snap.outputHash.slice(0, 16)}</p>
                <p className="mt-3"><strong>{rk.snap.resultsConsidered}</strong> tempos olhados · <strong>{rk.snap.resultsEligible}</strong> no ranking · {rk.snap.coverage.editions} corrida(s): {rk.snap.coverage.events.join(", ") || "—"}</p>
              </div>
              <div className="border-2 border-black bg-white p-4">
                <p className="t-label">quem ficou de fora e por quê</p>
                <ul className="mt-2 space-y-1">{rk.exclusions.length ? rk.exclusions.map(([r, n]) => <li key={r} className="flex justify-between gap-3"><span>{REASONS[r] ?? r}</span><span className="t-num font-bold">{n}</span></li>) : <li>ninguém</li>}</ul>
              </div>
              <div className="bg-black p-4 text-white">
                <p className="t-label text-acid">as regras, em poucas palavras</p>
                <ul className="mt-2 space-y-2">
                  <li>— cada um no seu ranking: cadeirantes e paralímpicos têm o deles;</li>
                  <li>— sem categoria informada, o tempo espera revisão;</li>
                  <li>— vale o tempo oficial da corrida; “pub” = tempo publicado sem mais detalhes;</li>
                  <li>— tempos iguais dividem a mesma posição;</li>
                  <li>— não juntamos pessoas só porque o nome é igual;</li>
                  <li>— corridas sem percurso medido ainda contam (avisamos quais são).</li>
                </ul>
              </div>
            </aside>
          </div>
        </div>
      </section>

      {/* 5 · Provas do top 100 */}
      <section aria-labelledby="top100" className="bg-white py-16">
        <div className="grid-ed gap-y-8">
          <div className="col-span-full lg:col-span-6"><p className="t-label">onde saíram os melhores tempos</p><h2 id="top100" className="t-h1 mt-2">as corridas mais rápidas.</h2><p className="t-lead mt-3">Em quais corridas saíram os {top.topCount} melhores tempos de {def.label} {sex === "F" ? "feminino" : "masculino"}.</p></div>
          <ul className="col-span-full space-y-3 lg:col-span-6">
            {top.events.map((e) => (
              <li key={e.slug + e.year}>
                <div className="flex justify-between text-sm"><Link href={`/ranking/provas/${e.slug}/${e.year}`} className="font-bold underline">{e.event} {e.year}</Link><span className="t-num font-mono">{e.count} tempos</span></div>
                <div className="mt-1 h-4 bg-black/10"><div className={`h-full origin-left ${TONE[def.tone].split(" ")[0]}`} style={{ transform: `scaleX(${e.count / Math.max(1, top.topCount)})` }} /></div>
              </li>
            ))}
          </ul>
          <dl className="col-span-full grid grid-cols-2 gap-px border-y-2 border-black bg-black/15 md:grid-cols-4">
            {top.percentiles.map((p) => <div key={p.l} className="bg-white py-4 md:px-4"><dt className="font-mono text-xs uppercase">ritmo/km · {p.l}</dt><dd className="t-num mt-1 text-3xl font-black italic">{formatPace(p.v)}</dd></div>)}
          </dl>
          <p className="col-span-full text-sm text-black/75">Ritmo = minutos para correr 1 km. Cada corrida aparece uma vez. Ao todo: {top.population} tempos.</p>
        </div>
      </section>

      {/* 6 · Assessorias */}
      <section aria-labelledby="teams" className="grain bg-black py-16 text-white" data-theme="dark">
        <div className="grid-ed gap-y-8">
          <div className="col-span-full lg:col-span-7"><p className="font-mono text-xs uppercase text-acid">equipes e assessorias</p><h2 id="teams" className="t-h1 mt-2">ranking de assessorias.</h2><p className="t-lead mt-3 text-white/80">Dois jeitos de ver: quem levou mais gente até a chegada e quem foi mais rápido. Usamos o nome da equipe que o corredor informou na inscrição ({teams.teams} equipes em {def.label}).</p></div>
          <div className="col-span-full grid gap-6 md:grid-cols-2">
            <div className="bg-paper p-5 text-black">
              <p className="t-label">mais gente</p><h3 className="text-2xl font-black italic">mais chegadas.</h3>
              <ol className="mt-4 divide-y divide-black/10">{teams.volume.map((t, i) => <li key={t.key} className="grid grid-cols-[2rem_1fr_auto] gap-2 py-2"><span className="t-num font-black italic">{i + 1}</span><TeamName name={t.name} club={clubs.get(t.key)} /><span className="t-num font-mono">{t.finishers}</span></li>)}</ol>
            </div>
            <div className="bg-sun p-5 text-black">
              <p className="t-label">mais rápidas · {sex === "F" ? "feminino" : "masculino"}</p><h3 className="text-2xl font-black italic">média dos 3 melhores tempos.</h3>
              <ol className="mt-4 divide-y divide-black/15">{teams.efficiency.length ? teams.efficiency.map((t, i) => <li key={t.key} className="grid grid-cols-[2rem_1fr_auto] gap-2 py-2"><span className="t-num font-black italic">{i + 1}</span><TeamName name={t.name} club={clubs.get(t.key)} /><span className="t-num font-mono">{formatRaceTime(t.avgTop3)}</span></li>) : <li className="py-2">Nenhuma equipe com 3 ou mais corredores neste filtro.</li>}</ol>
            </div>
          </div>
          <p className="col-span-full text-sm text-white/75">Se o nome da equipe foi escrito de jeitos diferentes, ela aparece separada. Assessorias cadastradas e aprovadas aparecem com o nome oficial e o selo. <a href="/assessorias" className="underline">Cadastre a sua</a>.</p>
        </div>
      </section>

      {/* 7 · Compare seu tempo */}
      <section id="comparar" aria-labelledby="cmp" className="grain grain-light scroll-mt-24 bg-paper py-16">
        <div className="grid-ed gap-y-8">
          <div className="col-span-full"><p className="t-label">seu tempo</p><h2 id="cmp" className="t-h1 mt-2">compare seu tempo.</h2><p className="t-lead mt-3">Digite seu tempo e descubra quantas pessoas você deixaria para trás.</p></div>
          <div className="col-span-full border-2 border-black bg-white p-6"><CompareTime defaults={{ d: def.slug, s: sex }} ages={rk.options.ages} /></div>
        </div>
      </section>

      {/* 8 · Provas na base */}
      <section aria-labelledby="provas" className="bg-white py-16">
        <div className="grid-ed gap-y-6">
          <div className="col-span-full"><p className="t-label">de onde vêm os tempos</p><h2 id="provas" className="t-h1 mt-2">corridas no ranking.</h2></div>
          <ul className="col-span-full grid gap-4 md:grid-cols-2">
            {evs.map((e) => (
              <li key={e.slug + e.year}>
                <Link href={`/ranking/provas/${e.slug}/${e.year}`} className="grid grid-cols-[auto_1fr] gap-5 border-2 border-black p-5 transition-transform hover:-translate-y-0.5 hover:shadow-[6px_6px_0_#000]">
                  <DateBlock date={e.date} />
                  <div className="min-w-0">
                    <p className="break-words text-xl font-black italic">{e.event} {e.year}</p>
                    <p className="text-sm text-black/75">{e.city ?? ""}{e.uf ? ` · ${e.uf}` : ""} · {e.finishers.toLocaleString("pt-BR")} chegadas{e.timing ? ` · ${e.timing}` : ""}</p>
                    <div className="mt-3 flex flex-wrap gap-2">{e.dist.map(([l, n]) => <span key={l} className="border border-black px-2 py-1 font-mono text-xs"><strong>{l}</strong> | {n.toLocaleString("pt-BR")}</span>)}</div>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* 9 · É você? */}
      <section className="grain bg-sun py-14">
        <div className="grid-ed items-center gap-y-6">
          <p className="t-h1 col-span-full lg:col-span-7">coloque suas marcas no ranking.</p>
          <div className="col-span-full lg:col-span-4 lg:col-start-9">
            <p className="font-serif text-lg">Achou seu nome? Toque em “é meu”. Não achou a prova? Cadastre a prova e o seu tempo. Nossa equipe confere e a marca entra no ranking.</p>
            <div className="mt-4 flex flex-wrap gap-3"><Link href="/cadastro" className="inline-flex h-14 items-center bg-black px-6 font-black text-white">colocar minhas marcas</Link><Link href="/minha-conta/resultados" className="inline-flex h-14 items-center border-2 border-black px-6 font-black">já tenho conta</Link></div>
          </div>
        </div>
      </section>
    </div>
  );
}

/** Faixa etária padronizada; quem só aparece na classificação geral da fonte não tem faixa declarada. */
function faixa(age: string | null, cat: string | null) { return age ?? (cat && /^geral/i.test(cat) ? "geral" : cat ?? "—"); }
function pct(v: number | null) { return v === null ? "—" : `${v.toLocaleString("pt-BR")}%`; }
function paceOf(ms: number, def: DistanceDef) { const km = def.key === "5K" ? 5 : def.key === "10K" ? 10 : def.key === "HALF_MARATHON" ? 21.0975 : 42.195; return Math.round(ms / 1000 / km); }


/** Nome da equipe no ranking: com assessoria aprovada, mostra o nome oficial + selo. */
function TeamName({ name, club }: { name: string; club?: { name: string; level: string } }) {
  if (!club) return <span className="truncate">{name}</span>;
  return <span className="flex min-w-0 items-center gap-1.5"><span className="truncate font-bold">{club.name}</span><ClubSeal level={club.level} compact /></span>;
}
