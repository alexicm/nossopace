import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { Badge, fmtInt } from "../../../_ui";

export const dynamic = "force-dynamic";

export default async function JobPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const d = await db();
  const [job] = await d.query<Record<string, unknown>>(`select * from extraction_jobs where id = $1`, [id]);
  if (!job) notFound();
  const cps = await d.query<Record<string, unknown>>(`select * from extraction_checkpoints where job_id = $1 order by partition_key`, [id]);
  const logs = await d.query<Record<string, unknown>>(`select level, code, message, created_at::text t from extraction_logs where job_id = $1 order by id`, [id]);
  const docs = await d.query<Record<string, unknown>>(`select partition_key, url, content_type, byte_size, content_sha256 from raw_documents where job_id = $1 order by fetched_at`, [id]);
  const stats = (job.stats ?? {}) as { quality?: { score: number; components: Array<{ key: string; label: string; weight: number; value: number; criteria: string }> } } & Record<string, unknown>;

  return (
    <div className="space-y-6">
      <Link href="/os/jobs" className="text-xs text-mute hover:text-text">← Jobs</Link>
      <div className="flex items-center gap-3">
        <h1 className="text-2xl font-semibold num">{id.slice(0, 8)}</h1>
        <Badge v={String(job.status)} />
        <span className="text-sm text-mute">{String(job.source_id)} · {String(job.adapter_id)}@{String(job.adapter_version)} · modo {String(job.mode)}</span>
      </div>
      {job.error ? <p className="text-sm text-bad">{String(job.error)}</p> : null}
      <p className="text-xs text-mute">Comandos: <code className="num">pnpm worker resume {id}</code> · <code className="num">pnpm worker pause {id}</code> · <code className="num">pnpm worker export {id}</code></p>

      <section className="grid md:grid-cols-2 gap-4">
        <div className="rounded-xl border border-line bg-panel p-4">
          <h2 className="font-medium">Checkpoints</h2>
          <table className="w-full text-sm mt-2"><tbody className="divide-y divide-line">
            {cps.map((c) => (
              <tr key={String(c.partition_key)}><td className="py-1.5">{String(c.partition_key)}</td><td className="num text-mute">{String(c.pages_done)} pág · {fmtInt(c.records_done)} reg</td><td className="text-right">{c.completed ? <Badge v="COMPLETED" /> : <Badge v="PAUSED" />}</td></tr>
            ))}
          </tbody></table>
        </div>
        <div className="rounded-xl border border-line bg-panel p-4">
          <h2 className="font-medium">Data Quality Score {stats.quality ? <span className="num text-volt ml-2">{stats.quality.score}</span> : null}</h2>
          <ul className="mt-2 space-y-1.5 text-sm">
            {stats.quality?.components.map((c) => (
              <li key={c.key} title={c.criteria} className="grid grid-cols-[1fr_auto] gap-2">
                <span>{c.label} <span className="text-mute text-xs">(peso {Math.round(c.weight * 100)}%)</span></span>
                <span className="num">{(c.value * 100).toFixed(1)}</span>
                <span className="col-span-2 h-1 rounded bg-line overflow-hidden"><span className="block h-full bg-volt" style={{ width: `${c.value * 100}%` }} /></span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="rounded-xl border border-line bg-panel p-4">
        <h2 className="font-medium">Bronze · documentos brutos</h2>
        <ul className="mt-2 text-xs space-y-1">
          {docs.map((x) => <li key={String(x.content_sha256)} className="flex gap-3"><span className="num text-mute">{String(x.content_sha256).slice(0, 12)}</span><a href={String(x.url)} className="underline truncate" target="_blank" rel="noopener nofollow">{String(x.url)}</a><span className="ml-auto num text-mute">{fmtInt(Math.round(Number(x.byte_size) / 1024))} KB</span></li>)}
        </ul>
      </section>

      <section className="rounded-xl border border-line bg-panel p-4">
        <h2 className="font-medium">Log</h2>
        <ol className="mt-2 text-xs space-y-1 num">
          {logs.map((l, i) => <li key={i} className={l.level === "error" ? "text-bad" : l.level === "warn" ? "text-warn" : "text-mute"}>{String(l.t).slice(11, 19)} [{String(l.code ?? l.level)}] {String(l.message)}</li>)}
        </ol>
      </section>
    </div>
  );
}
