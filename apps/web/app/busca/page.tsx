import Link from "next/link";
import { db, publishedFilter } from "@/lib/db";
import { Empty, fmtDate, Time } from "../_ui";

export const dynamic = "force-dynamic";
export const metadata = { title: "Busca", robots: { index: false } };

export default async function Busca({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const q = ((await searchParams).q ?? "").trim().slice(0, 80);
  const d = await db();
  const rows = q.length >= 3
    ? await d.query<Record<string, unknown>>(
        `select r.id, r.normalized_athlete_name, r.athlete_city, r.athlete_state, r.original_category, dist.label, ev.name, ev.slug, ed.year, ed.event_date::text event_date,
                coalesce(r.official_time_ms, r.gross_time_ms, r.net_time_ms, r.reported_time_ms) t, similarity(r.athlete_name_key, public.name_key($1)) sim
           from race_results r join race_distances dist on dist.id = r.distance_id join race_editions ed on ed.id = r.edition_id join race_events ev on ev.id = ed.event_id
          where ${publishedFilter()} and (r.athlete_name_key % public.name_key($1) or r.athlete_name_key like '%' || public.name_key($1) || '%')
          order by sim desc, t limit 50`, [q])
    : [];
  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-semibold tracking-tight">Busca</h1>
      <form className="flex max-w-xl rounded-xl border border-line bg-panel">
        <input name="q" defaultValue={q} placeholder="Nome do atleta" className="flex-1 bg-transparent px-4 py-3 outline-none" />
        <button className="px-4 text-volt">Buscar</button>
      </form>
      <p className="text-xs text-mute">Resultados com nomes parecidos podem ser de pessoas diferentes. Nenhuma identidade é definida só pelo nome.</p>
      {q.length < 3 ? <Empty>Digite ao menos 3 letras.</Empty> : rows.length === 0 ? <Empty>Nada encontrado para “{q}”.</Empty> : (
        <ul className="divide-y divide-line rounded-xl border border-line bg-panel">
          {rows.map((r) => (
            <li key={String(r.id)}>
              <Link href={`/provas/${r.slug}/${r.year}?q=${encodeURIComponent(q)}`} className="flex flex-wrap gap-x-4 px-4 py-3 hover:bg-panel-2 text-sm">
                <span className="font-medium">{String(r.normalized_athlete_name)}</span>
                <span className="text-mute">{String(r.athlete_city ?? "")} {String(r.athlete_state ?? "")}</span>
                <span className="text-mute">{String(r.name)} · {String(r.label)} · {fmtDate(r.event_date)}</span>
                <span className="ml-auto"><Time ms={r.t as number} /></span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
