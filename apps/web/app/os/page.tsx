import Link from "next/link";
import { db } from "@/lib/db";
import { Badge, fmtDate, fmtInt, Stat } from "../_ui";

export const dynamic = "force-dynamic";
export const metadata = { title: "Running Data OS", robots: { index: false } };

/**
 * Running Data OS · Overview. Indicadores 100% reais (consultas ao banco).
 * Em produção esta área exige login + admin_permissions (RLS); localmente é aberta.
 */
export default async function OsOverview() {
  const d = await db();
  const [k0] = await d.query<Record<string, number>>(`
    select (select count(*)::int from race_events) events_known,
           (select count(*)::int from race_editions where status in ('IMPORTED','UPDATED')) editions_imported,
           (select count(*)::int from raw_results) raw_results,
           (select count(*)::int from race_results) normalized,
           (select count(*)::int from race_results where ranking_eligible) eligible,
           (select count(*)::int from athletes) athletes_identified,
           (select count(*)::int from athletes where verification_status = 'VALIDATED') athletes_verified,
           (select count(*)::int from data_sources where collection_policy in ('ALLOWED','LICENSED')) sources_active,
           (select count(*)::int from data_sources where collection_policy = 'BLOCKED') sources_blocked,
           (select count(*)::int from extraction_jobs where status in ('RUNNING','PENDING','PAUSED')) jobs_active,
           (select count(*)::int from extraction_jobs where status = 'COMPLETED') jobs_ok,
           (select count(*)::int from extraction_jobs where status in ('FAILED','BLOCKED','COMPLETED')) jobs_finished,
           (select count(*)::int from quality_issues where status = 'OPEN' and severity in ('ERROR','BLOCKER')) issues_review,
           (select count(*)::int from result_conflicts where status = 'OPEN') conflicts_open,
           (select coalesce(sum(cost_usd),0)::float from ai_executions where created_at > now() - interval '30 days') ai_cost_30d,
           (select count(*)::int from ai_executions) ai_calls`);
  const k = k0 as Record<string, number> & { jobs_ok: number; jobs_finished: number; issues_review: number; conflicts_open: number };
  const jobs = await d.query<Record<string, unknown>>(`select id, source_id, adapter_id, adapter_version, status, mode, stats, error, created_at::text created_at from extraction_jobs order by created_at desc limit 20`);
  const sources = await d.query<Record<string, unknown>>(`select id, name, collection_policy from data_sources order by name`);
  const issues = await d.query<Record<string, unknown>>(`select rule_code, severity, count(*)::int n from quality_issues where status='OPEN' group by 1,2 order by case severity when 'BLOCKER' then 0 when 'ERROR' then 1 when 'WARNING' then 2 else 3 end, n desc`);
  const successRate = k.jobs_finished ? Math.round((k.jobs_ok / k.jobs_finished) * 100) : null;

  return (
    <div className="space-y-8">
      <div className="flex items-end justify-between">
        <div>
          <p className="text-xs text-volt uppercase tracking-[0.2em]">Running Data OS</p>
          <h1 className="text-3xl font-semibold tracking-tight">Overview</h1>
        </div>
        <nav className="flex gap-2 text-sm">
          <Link href="/os/jobs" className="px-3 py-1.5 rounded-lg border border-line text-mute hover:text-text">Extraction Jobs</Link>
          <Link href="/os/qualidade" className="px-3 py-1.5 rounded-lg border border-line text-mute hover:text-text">Data Quality</Link>
        </nav>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-3">
        <Stat label="Provas conhecidas" value={fmtInt(k.events_known)} />
        <Stat label="Edições importadas" value={fmtInt(k.editions_imported)} />
        <Stat label="Resultados brutos" value={fmtInt(k.raw_results)} hint="Bronze (todas as execuções)" />
        <Stat label="Normalizados" value={fmtInt(k.normalized)} hint="Silver, únicos" />
        <Stat label="Elegíveis" value={fmtInt(k.eligible)} />
        <Stat label="Pendências de revisão" value={fmtInt(k.issues_review + k.conflicts_open)} hint="erros + conflitos" />
        <Stat label="Atletas identificados" value={fmtInt(k.athletes_identified)} hint="Athlete ID: fase 6" />
        <Stat label="Atletas verificados" value={fmtInt(k.athletes_verified)} />
        <Stat label="Fontes ativas" value={fmtInt(k.sources_active)} hint={`${k.sources_blocked} bloqueadas por termos`} />
        <Stat label="Jobs ativos" value={fmtInt(k.jobs_active)} />
        <Stat label="Taxa de sucesso" value={successRate === null ? "—" : `${successRate}%`} hint="jobs concluídos" />
        <Stat label="OpenAI (30 dias)" value={`US$ ${Number(k.ai_cost_30d).toFixed(2)}`} hint={`${k.ai_calls} chamadas`} />
      </div>

      <section>
        <h2 className="text-sm text-mute uppercase tracking-wider">Últimos jobs</h2>
        <div className="overflow-x-auto rounded-xl border border-line mt-3">
          <table className="w-full text-sm">
            <thead className="bg-panel text-xs text-mute"><tr className="text-left"><th className="px-3 py-2">Job</th><th className="px-3 py-2">Fonte · adapter</th><th className="px-3 py-2">Status</th><th className="px-3 py-2">Importação</th><th className="px-3 py-2">Qualidade</th><th className="px-3 py-2">Criado</th></tr></thead>
            <tbody className="divide-y divide-line">
              {jobs.map((j) => {
                const st = (j.stats ?? {}) as { import?: Record<string, number>; qualityScore?: number };
                return (
                  <tr key={String(j.id)} className="hover:bg-panel-2">
                    <td className="px-3 py-2 num"><Link href={`/os/jobs/${j.id}`} className="hover:underline">{String(j.id).slice(0, 8)}</Link></td>
                    <td className="px-3 py-2">{String(j.source_id)} <span className="text-mute">· {String(j.adapter_id)}@{String(j.adapter_version)}</span></td>
                    <td className="px-3 py-2"><Badge v={String(j.status)} /></td>
                    <td className="px-3 py-2 num text-xs text-mute">{st.import ? `+${st.import.inserted} novos · ${st.import.updated} atual. · ${st.import.unchanged} iguais` : String(j.error ?? "—").slice(0, 80)}</td>
                    <td className="px-3 py-2 num">{st.qualityScore ?? "—"}</td>
                    <td className="px-3 py-2 text-mute text-xs">{fmtDate(j.created_at)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      <div className="grid md:grid-cols-2 gap-4">
        <section className="rounded-xl border border-line bg-panel p-4">
          <h2 className="font-medium">Fontes e política de coleta</h2>
          <ul className="mt-3 space-y-1.5 text-sm">
            {sources.map((s) => <li key={String(s.id)} className="flex justify-between"><span>{String(s.name)}</span><Badge v={String(s.collection_policy)} /></li>)}
          </ul>
        </section>
        <section className="rounded-xl border border-line bg-panel p-4">
          <h2 className="font-medium">Sinalizações abertas</h2>
          <ul className="mt-3 space-y-1.5 text-sm">
            {issues.map((i) => <li key={`${i.rule_code}-${i.severity}`} className="flex gap-2 items-center"><Badge v={String(i.severity)} /><span className="text-mute">{String(i.rule_code)}</span><span className="num ml-auto">{fmtInt(i.n)}</span></li>)}
          </ul>
        </section>
      </div>
    </div>
  );
}
