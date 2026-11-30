import Link from "next/link";
import { TriangleAlert } from "lucide-react";
import { requireStaff } from "@/features/admin/access";
import { can } from "@/features/admin/roles";
import { Empty, PageTitle, Panel, StatusTag, fmtDateTime } from "@/features/admin/ui";
import { ReadOnlyNote } from "@/features/admin/RacesNav";
import { CONFLICT, ISSUE_STATUS, latestSnapshots, listConflicts, listIssues } from "@/features/admin/quality";
import { conflictAction, issuesAction, publishSnapshotsAction, recalcAction } from "@/features/admin/quality-actions";
import { formatRaceTime } from "@trb/shared";

export const metadata = { title: "Ranking e qualidade" };
export const maxDuration = 120;
const TABS = [["problemas", "problemas nos dados"], ["conflitos", "conflitos"], ["ranking", "foto oficial do ranking"]] as const;
const SEV: Record<string, ["bad" | "wait" | "mute", string]> = { BLOCKER: ["bad", "bloqueia"], ERROR: ["bad", "erro"], WARNING: ["wait", "atenção"], INFO: ["mute", "aviso"] };
const RULE: Record<string, string> = { "5K": "5 km", "10K": "10 km", HALF_MARATHON: "21 km", MARATHON: "42 km" };

export default async function Qualidade({ searchParams }: { searchParams: Promise<{ aba?: string }> }) {
  const staff = await requireStaff();
  const sp = await searchParams;
  const aba = TABS.find(([k]) => k === sp.aba)?.[0] ?? "problemas";
  const q = can(staff.role, "quality.review");
  const rk = can(staff.role, "ranking.publish");
  const btn = "h-10 px-3 text-sm font-semibold disabled:opacity-40";
  return (
    <>
      <PageTitle icon={TriangleAlert} title="ranking e qualidade." lead="O que o sistema achou de estranho nos resultados, e a foto oficial do ranking." />
      <nav aria-label="Abas" className="flex flex-wrap gap-2">{TABS.map(([k, l]) => <Link key={k} href={`/admin/qualidade?aba=${k}`} aria-current={aba === k ? "page" : undefined} className={`flex h-11 items-center px-4 text-sm font-bold ${aba === k ? "rounded-lg bg-black text-white" : "rounded-xl border border-black/10 bg-white"}`}>{l}</Link>)}</nav>
      <ReadOnlyNote demo={staff.demo} allowed={aba === "ranking" ? rk : q} />

      {aba === "problemas" && await (async () => {
        const { groups, items } = await listIssues("OPEN");
        return (
          <>
            {groups.length > 0 && <div className="flex flex-wrap gap-2">{groups.map((g) => <span key={g.rule_code + g.severity} className="rounded-xl border border-black/10 bg-white px-3 py-1 text-sm"><strong>{g.n}</strong> · {g.rule_code} <StatusTag tone={(SEV[g.severity] ?? SEV.INFO!)[0]}>{(SEV[g.severity] ?? SEV.INFO!)[1]}</StatusTag></span>)}</div>}
            {items.length === 0 ? <Empty>Nenhum problema em aberto nos dados. 🎉</Empty> : (
              <form action={issuesAction} className="space-y-3">
                <div className="flex flex-wrap gap-2">{(["ACKNOWLEDGED", "RESOLVED", "FALSE_POSITIVE"] as const).map((s) => <button key={s} name="status" value={s} disabled={!q} className={`${btn} rounded-xl border border-black/10 bg-white`}>marcar como “{ISSUE_STATUS[s]}”</button>)}</div>
                <ul className="divide-y divide-black/10 rounded-xl border border-black/10 bg-white">
                  {items.map((i) => { const s = SEV[String(i.severity)] ?? SEV.INFO!; return (
                    <li key={String(i.id)}><label className="flex cursor-pointer items-start gap-3 p-3 text-sm">
                      <input type="checkbox" name="ids" value={String(i.id)} disabled={!q} className="mt-1 size-5 accent-black" />
                      <span className="flex-1"><StatusTag tone={s[0]}>{s[1]}</StatusTag> <strong>{String(i.message)}</strong><span className="block text-xs text-black/70">{String(i.rule_code)}{i.name ? ` · ${i.name}` : ""}{i.event ? ` · ${i.event} ${i.year}` : ""} · {fmtDateTime(String(i.created_at))}</span></span>
                      {i.edition_id ? <Link href={`/admin/corridas/${i.edition_id}`} className="text-xs underline">corrida</Link> : null}
                    </label></li>); })}
                </ul>
              </form>
            )}
          </>
        );
      })()}

      {aba === "conflitos" && await (async () => {
        const list = await listConflicts(true);
        return list.length === 0 ? <Empty>Nenhum conflito em aberto.</Empty> : (
          <ul className="space-y-3">{list.map((c) => (
            <li key={String(c.id)} className="rounded-xl border border-black/10 bg-white p-4">
              <p className="text-xs font-medium text-black/60">{CONFLICT[String(c.conflict_type)] ?? String(c.conflict_type)} · {String(c.event ?? "")} {String(c.year ?? "")}</p>
              <div className="mt-2 grid gap-3 md:grid-cols-2">
                {(["a", "b"] as const).map((k) => <div key={k} className="border border-black/20 p-3 text-sm"><p className="font-bold">{String(c[`${k}_name`] ?? "—")}</p><p>peito {String(c[`${k}_bib`] ?? "—")} · {formatRaceTime(c[`${k}_time`] as number | null)} · fonte {String(c[`${k}_source`] ?? "—")}</p></div>)}
              </div>
              <form action={conflictAction} className="mt-3 flex flex-wrap gap-2">
                <input type="hidden" name="id" value={String(c.id)} />
                <label className="min-w-0 flex-1"><span className="sr-only">Decisão</span><input name="resolution" placeholder="o que decidiu (ex.: vale o resultado da fonte oficial)" disabled={!q} className="rounded-lg h-10 w-full rounded-lg border border-black/15 px-2" /></label>
                <button name="status" value="RESOLVED" disabled={!q} className={`${btn} bg-black text-white`}>resolvido</button>
                <button name="status" value="IGNORED" disabled={!q} className={`${btn} rounded-lg border border-black/15`}>ignorar</button>
              </form>
            </li>))}</ul>
        );
      })()}

      {aba === "ranking" && await (async () => {
        const snaps = await latestSnapshots();
        const pending = snaps.filter((s) => !s.published);
        return (
          <Panel title="foto oficial do ranking." action={<form action={recalcAction}><button disabled={!rk} className={`${btn} bg-black text-white`}>recalcular agora</button></form>}>
            <p className="mb-4 text-sm">A foto guarda exatamente quem estava em cada posição, com um código (hash) que prova que ninguém mexeu depois. Recalcule depois de publicar corridas; confira os números e torne a foto oficial.</p>
            {snaps.length === 0 ? <Empty>Nenhuma foto ainda. Clique em “recalcular agora”.</Empty> : (
              <form action={publishSnapshotsAction} className="space-y-3">
                <ul className="divide-y divide-black/10">{snaps.map((s) => {
                  const rid = String(s.rule_id).replace(/^brasil-open-/, ""); const sex = rid.slice(rid.lastIndexOf("-") + 1); const dist = rid.slice(0, rid.lastIndexOf("-"));
                  const delta = s.prev_eligible == null ? null : Number(s.results_eligible) - Number(s.prev_eligible);
                  return (
                    <li key={String(s.id)} className="flex flex-wrap items-center gap-3 py-2 text-sm">
                      {!s.published && <input type="checkbox" name="ids" value={String(s.id)} defaultChecked disabled={!rk} aria-label={`publicar ${s.rule_id}`} className="size-5 accent-black" />}
                      <strong className="w-40">{RULE[String(dist).toUpperCase()] ?? String(s.rule_id)} · {sex === "f" ? "feminino" : sex === "m" ? "masculino" : String(sex ?? "")}</strong>
                      <span className="t-num">{Number(s.results_eligible).toLocaleString("pt-BR")} no ranking{delta != null && delta !== 0 ? ` (${delta > 0 ? "+" : ""}${delta})` : ""}</span>
                      <span className="text-black/70">{Number(s.editions)} corrida(s) · {Number(s.exclusions_count)} de fora</span>
                      <span className="font-mono text-xs">{String(s.output_hash).slice(0, 12)}</span>
                      {s.published ? <StatusTag tone="ok">oficial</StatusTag> : <StatusTag tone="wait">nova, não oficial</StatusTag>}
                      <span className="ml-auto font-mono text-xs">{fmtDateTime(String(s.generated_at))}</span>
                    </li>);
                })}</ul>
                {pending.length > 0 && <button disabled={!rk} className={`${btn} bg-black text-white`}>tornar oficiais as {pending.length} fotos marcadas</button>}
              </form>
            )}
          </Panel>
        );
      })()}
    </>
  );
}
