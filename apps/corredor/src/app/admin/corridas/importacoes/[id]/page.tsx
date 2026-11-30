import Link from "next/link";
import { notFound } from "next/navigation";
import { CalendarDays } from "lucide-react";
import { requireStaff } from "@/features/admin/access";
import { PageTitle, Panel, StatusTag, StatCard, fmtDateTime } from "@/features/admin/ui";
import { RacesNav } from "@/features/admin/RacesNav";
import { getJob, JOB } from "@/features/admin/races";

export const metadata = { title: "Importação" };

export default async function Importacao({ params }: { params: Promise<{ id: string }> }) {
  await requireStaff();
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const j = await getJob(id);
  if (!j) notFound();
  const s = JOB[String(j.status)] ?? (["mute", String(j.status)] as const);
  const st = (j.stats ?? {}) as Record<string, unknown>;
  const num = (k: string) => (typeof st[k] === "number" ? (st[k] as number) : null);
  return (
    <>
      <Link href="/admin/corridas/importacoes" className="text-sm font-bold underline">← todas as importações</Link>
      <PageTitle icon={CalendarDays} title={`${String(j.event ?? j.input_file_name ?? "importação")}${j.year ? ` ${j.year}` : ""}.`} lead={`${String(j.input_file_name ?? j.input_url ?? "")} · começou ${fmtDateTime(String(j.created_s))}${j.requested_by ? ` · por ${j.requested_by}` : ""}`}>
        <StatusTag tone={s[0]}>{s[1]}</StatusTag>
      </PageTitle>
      <RacesNav current="" />
      <section className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {[["linhas lidas", "rawResults"], ["importados", "imported"], ["atualizados", "updated"], ["com problema", "issues"]].map(([l, k]) => <StatCard key={k} label={l!} value={num(k!) ?? "—"} />)}
      </section>
      {j.error ? <p className="rounded-xl border border-red-200 bg-white p-3 font-bold">Erro: {String(j.error)}</p> : null}
      {j.edition_id ? <Link href={`/admin/corridas/${j.edition_id}`} className="inline-block bg-black px-5 py-3 font-bold text-white">abrir a corrida e decidir se publica →</Link> : null}
      <div className="grid gap-6 xl:grid-cols-2">
        <Panel title="problemas encontrados.">
          {j.issues.length === 0 ? <p className="text-sm">Nenhum problema. 🎉</p> : <ul className="space-y-1 text-sm">{j.issues.map((i, k) => <li key={k} className="flex gap-2"><StatusTag tone={i.severity === "ERROR" || i.severity === "BLOCKER" ? "bad" : i.severity === "WARNING" ? "wait" : "mute"}>{String(i.severity).toLowerCase()}</StatusTag>{String(i.message)}</li>)}</ul>}
        </Panel>
        <Panel title="registro.">
          <ul className="max-h-96 space-y-1 overflow-y-auto font-mono text-xs">{j.logs.map((l, k) => <li key={k}><span className={l.level === "error" ? "text-pink" : l.level === "warn" ? "font-bold" : ""}>{String(l.level)}</span> {String(l.message)}</li>)}</ul>
        </Panel>
      </div>
      <details className="text-xs"><summary className="cursor-pointer font-bold">números técnicos</summary><pre className="mt-2 overflow-x-auto bg-white p-3">{JSON.stringify(st, null, 2)}</pre></details>
    </>
  );
}
