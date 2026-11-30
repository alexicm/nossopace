import Link from "next/link";
import { notFound } from "next/navigation";
import { db, publishedFilter } from "@/lib/db";
import { Badge, fmtDate, fmtInt, Pace, Stat, Time } from "../../../_ui";

export const dynamic = "force-dynamic";

export default async function EditionPage({ params, searchParams }: { params: Promise<{ slug: string; ano: string }>; searchParams: Promise<{ d?: string; q?: string }> }) {
  const { slug, ano } = await params;
  const sp = await searchParams;
  const d = await db();
  const [ed] = await d.query<Record<string, unknown>>(
    `select ed.*, ed.event_date::text event_date_s, ev.name, ev.slug from race_editions ed join race_events ev on ev.id = ed.event_id
      where ev.slug = $1 and ed.year = $2 and ${publishedFilter()} limit 1`, [slug, Number(ano)]);
  if (!ed) notFound();
  const distances = await d.query<Record<string, unknown>>(
    `select d.*, count(r.id)::int results, sum(case when r.ranking_eligible then 1 else 0 end)::int eligible,
            min(coalesce(r.official_time_ms, r.gross_time_ms, r.net_time_ms, r.reported_time_ms)) filter (where r.competitive_sex='M' and r.sport_class='OPEN') best_m,
            min(coalesce(r.official_time_ms, r.gross_time_ms, r.net_time_ms, r.reported_time_ms)) filter (where r.competitive_sex='F' and r.sport_class='OPEN') best_f
       from race_distances d left join race_results r on r.distance_id = d.id where d.edition_id = $1 group by d.id order by d.declared_distance_mm desc nulls last`, [ed.id]);
  const current = distances.find((x) => x.source_key === sp.d) ?? distances[0];
  const q = (sp.q ?? "").trim();
  const results = current
    ? await d.query<Record<string, unknown>>(
        `select * from race_results where distance_id = $1 ${q ? "and (athlete_name_key % public.name_key($2) or athlete_name_key like '%' || public.name_key($2) || '%' or bib_number = $2)" : ""}
          order by overall_rank nulls last, coalesce(official_time_ms, gross_time_ms, net_time_ms, reported_time_ms) nulls last limit 2000`,
        q ? [current.id, q] : [current.id])
    : [];
  const issues = await d.query<{ rule_code: string; severity: string; n: number }>(
    `select rule_code, severity, count(*)::int n from quality_issues where edition_id = $1 and severity <> 'INFO' group by 1,2 order by 3 desc`, [ed.id]);

  return (
    <div className="space-y-6">
      <div>
        <Link href="/provas" className="text-xs text-mute hover:text-text">← Provas</Link>
        <h1 className="text-3xl font-semibold tracking-tight mt-2">{ed.edition_number ? `${ed.edition_number}ª ` : ""}{String(ed.name)} {String(ed.year)}</h1>
        <p className="text-sm text-mute mt-1">
          {fmtDate(ed.event_date_s)} · {String(ed.city ?? "")} {String(ed.state ?? "")} · Cronometragem: {String(ed.timing_company ?? "—")}
          {!ed.published && <span className="ml-2"><Badge v="UNDER_REVIEW" /> não publicado</span>}
        </p>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {distances.map((x) => (
          <Link key={String(x.id)} href={`?d=${encodeURIComponent(String(x.source_key))}`} className={`rounded-xl border p-4 ${x.id === current?.id ? "border-volt bg-panel-2" : "border-line bg-panel hover:border-volt/50"}`}>
            <div className="font-medium">{String(x.label)}</div>
            <div className="num text-2xl mt-1">{fmtInt(x.results)}</div>
            <div className="text-[11px] text-mute">concluintes · {fmtInt(x.eligible)} elegíveis</div>
            <div className="text-[11px] text-mute mt-2 num">M <Time ms={x.best_m as number} /> · F <Time ms={x.best_f as number} /></div>
          </Link>
        ))}
      </div>

      {issues.length > 0 && (
        <details className="rounded-xl border border-line bg-panel p-4 text-sm">
          <summary className="cursor-pointer">Relatório de integridade · {issues.reduce((s, i) => s + i.n, 0)} sinalizações</summary>
          <ul className="mt-2 space-y-1 text-mute">
            {issues.map((i) => <li key={i.rule_code} className="flex gap-2"><Badge v={i.severity} /> {i.rule_code} <span className="num ml-auto">{i.n}</span></li>)}
          </ul>
        </details>
      )}

      <form className="flex max-w-md rounded-lg border border-line bg-panel">
        <input type="hidden" name="d" value={String(current?.source_key ?? "")} />
        <input name="q" defaultValue={q} placeholder="Nome ou número de peito" className="flex-1 bg-transparent px-3 py-2 text-sm outline-none" />
        <button className="px-3 text-sm text-volt">Filtrar</button>
      </form>

      <div className="overflow-x-auto rounded-xl border border-line">
        <table className="w-full text-sm">
          <thead className="bg-panel text-mute text-xs">
            <tr className="text-left">
              <th className="px-3 py-2">Geral</th><th className="px-3 py-2">Atleta</th><th className="px-3 py-2">Peito</th><th className="px-3 py-2">Tempo</th>
              <th className="px-3 py-2 hidden md:table-cell">Pace</th><th className="px-3 py-2">Sexo</th><th className="px-3 py-2 hidden md:table-cell">Categoria</th>
              <th className="px-3 py-2 hidden lg:table-cell">Equipe</th><th className="px-3 py-2">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {results.map((r) => (
              <tr key={String(r.id)} className="hover:bg-panel-2">
                <td className="px-3 py-2 num text-mute">{String(r.overall_rank ?? "—")}</td>
                <td className="px-3 py-2">{String(r.normalized_athlete_name)}<div className="text-[11px] text-mute">{String(r.athlete_city ?? "")}{r.athlete_state ? ` · ${r.athlete_state}` : ""}</div></td>
                <td className="px-3 py-2 num text-mute">{String(r.bib_number ?? "—")}</td>
                <td className="px-3 py-2"><Time ms={(r.official_time_ms ?? r.gross_time_ms ?? r.net_time_ms ?? r.reported_time_ms) as number} basis={r.official_time_ms || r.gross_time_ms || r.net_time_ms ? undefined : "reported"} /></td>
                <td className="px-3 py-2 hidden md:table-cell"><Pace s={r.pace_seconds_per_km as number} /></td>
                <td className="px-3 py-2 text-mute">{String(r.competitive_sex)}{r.gender_rank ? <span className="num"> · {String(r.gender_rank)}º</span> : null}</td>
                <td className="px-3 py-2 hidden md:table-cell text-mute">{String(r.original_category ?? "—")}</td>
                <td className="px-3 py-2 hidden lg:table-cell text-mute truncate max-w-48">{String(r.original_team_name ?? "—")}</td>
                <td className="px-3 py-2">{r.ranking_eligible ? <Badge v="VALIDATED" /> : <span title={(r.ineligibility_reasons as string[]).join(", ")}><Badge v={String(r.result_verification_status === "VALIDATED" ? "UNKNOWN" : r.result_verification_status)} /></span>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="text-xs text-mute">
        Fonte: <a href={String(results[0]?.source_url ?? ed.results_url ?? "#")} className="underline" rel="nofollow noopener" target="_blank">{String(results[0]?.source_url ?? ed.results_url ?? "—")}</a> ·
        cada linha guarda o hash do registro original (Bronze). Coluna “Tempo” da fonte não declara se é bruto ou líquido.
      </p>
    </div>
  );
}
