import Link from "next/link";
import { db } from "@/lib/db";
import { Badge, Time } from "../../_ui";

export const dynamic = "force-dynamic";

export default async function Qualidade() {
  const d = await db();
  const rows = await d.query<Record<string, unknown>>(`
    select q.rule_code, q.severity, q.message, r.normalized_athlete_name, r.bib_number, r.original_category, d.label,
           coalesce(r.official_time_ms, r.gross_time_ms, r.net_time_ms, r.reported_time_ms) t, r.source_url
      from quality_issues q left join race_results r on r.id = q.result_id left join race_distances d on d.id = r.distance_id
     where q.status = 'OPEN' and q.severity in ('BLOCKER','ERROR','WARNING')
     order by case q.severity when 'BLOCKER' then 0 when 'ERROR' then 1 else 2 end, q.rule_code limit 300`);
  return (
    <div className="space-y-6">
      <Link href="/os" className="text-xs text-mute hover:text-text">← Overview</Link>
      <h1 className="text-2xl font-semibold">Data Quality · fila de revisão</h1>
      <p className="text-sm text-mute">Sinalizações não alteram dados. A decisão (corrigir, aceitar, rejeitar) é humana e fica auditada.</p>
      <div className="overflow-x-auto rounded-xl border border-line">
        <table className="w-full text-sm">
          <thead className="bg-panel text-xs text-mute"><tr className="text-left"><th className="px-3 py-2">Severidade</th><th className="px-3 py-2">Regra</th><th className="px-3 py-2">Atleta</th><th className="px-3 py-2">Dist.</th><th className="px-3 py-2">Categoria</th><th className="px-3 py-2">Tempo</th><th className="px-3 py-2">Mensagem</th></tr></thead>
          <tbody className="divide-y divide-line">
            {rows.map((r, i) => (
              <tr key={i}><td className="px-3 py-2"><Badge v={String(r.severity)} /></td><td className="px-3 py-2 text-xs">{String(r.rule_code)}</td><td className="px-3 py-2">{String(r.normalized_athlete_name ?? "—")} <span className="text-mute num">#{String(r.bib_number ?? "")}</span></td><td className="px-3 py-2">{String(r.label ?? "")}</td><td className="px-3 py-2 text-mute">{String(r.original_category ?? "")}</td><td className="px-3 py-2"><Time ms={r.t as number} /></td><td className="px-3 py-2 text-xs text-mute">{String(r.message)}</td></tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
