import Link from "next/link";
import { CalendarDays } from "lucide-react";
import { requireStaff } from "@/features/admin/access";
import { can } from "@/features/admin/roles";
import { Empty, PageTitle, ReadOnly, StatusTag, fmtDate, fmtDateTime } from "@/features/admin/ui";
import { RacesNav } from "@/features/admin/RacesNav";
import { MARK_DIST, listReportedMarks } from "@/features/marks/service";
import { approveMarkAction, rejectMarkAction } from "@/features/marks/actions";
import { formatRaceTime } from "@trb/shared";

export const metadata = { title: "Marcas informadas" };
const TABS = [["EM_CONFERENCIA", "para conferir"], ["APROVADA", "aprovadas"], ["RECUSADA", "recusadas"]] as const;

/** Marcas que o corredor cadastrou porque não achou a prova na base. */
export default async function Marcas({ searchParams }: { searchParams: Promise<{ fila?: string }> }) {
  const staff = await requireStaff();
  const sp = await searchParams;
  const fila = (TABS.find(([k]) => k === sp.fila)?.[0] ?? "EM_CONFERENCIA") as (typeof TABS)[number][0];
  const list = await listReportedMarks(fila);
  const allowed = can(staff.role, "marks.review");
  return (
    <>
      <PageTitle icon={CalendarDays} title="Marcas informadas" lead="O corredor não achou a prova e cadastrou o próprio tempo. Confira o comprovante e decida se entra no ranking." />
      <RacesNav current="/admin/corridas/marcas" />
      {!allowed && <ReadOnly>{staff.demo ? "Painel de exemplo: nada pode ser alterado." : "Seu papel só permite ver."}</ReadOnly>}
      <nav aria-label="Filas" className="flex flex-wrap gap-2 text-sm">{TABS.map(([k, l]) => <Link key={k} href={`/admin/corridas/marcas?fila=${k}`} aria-current={fila === k ? "page" : undefined} className={`rounded-lg px-3 py-1.5 ${fila === k ? "bg-black text-white" : "border border-black/15 bg-white"}`}>{l}</Link>)}</nav>
      {list.length === 0 ? <Empty>Nenhuma marca nesta fila.</Empty> : (
        <ul className="space-y-3">
          {list.map((m) => (
            <li key={String(m.id)} data-mark className="rounded-xl border border-black/10 bg-white">
              <div className="grid gap-4 p-5 md:grid-cols-3">
                <div>
                  <p className="text-xs font-medium text-black/60">corredor</p>
                  <p className="font-semibold">{m.profile_id ? <Link href={`/admin/corredores/${m.profile_id}`} className="underline">{String(m.display_name)}</Link> : String(m.display_name)}</p>
                  <p className="text-xs text-black/60">carteirinha {String(m.registration_number ?? "—")} · enviou {fmtDateTime(String(m.created_s))}</p>
                </div>
                <div>
                  <p className="text-xs font-medium text-black/60">prova</p>
                  <p className="font-semibold">{String(m.event_name)}</p>
                  <p className="text-sm text-black/70">{fmtDate(String(m.event_date_s) + "T12:00")}{m.city ? ` · ${m.city}` : ""}{m.uf ? `/${String(m.uf).trim()}` : ""}</p>
                  {Number(m.same_event) > 1 && <p className="mt-1 text-xs text-sky-800">{Number(m.same_event)} marcas informadas para esta prova</p>}
                </div>
                <div>
                  <p className="text-xs font-medium text-black/60">marca</p>
                  <p className="text-2xl font-semibold tabular-nums">{formatRaceTime(Number(m.time_ms))}</p>
                  <p className="text-sm text-black/70">{MARK_DIST[m.distance as keyof typeof MARK_DIST] ?? String(m.distance)}{m.distance === "OUTRA" && m.distance_km ? ` (${m.distance_km} km)` : ""} · {m.competitive_sex === "F" ? "feminino" : m.competitive_sex === "M" ? "masculino" : "categoria?"}{m.bib ? ` · peito ${m.bib}` : ""}</p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2 border-t border-black/5 px-5 py-3 text-sm">
                {m.proof_document_id ? <a href={`/admin/corridas/marcas/comprovante/${m.id}`} target="_blank" rel="noopener noreferrer" className="rounded-lg border border-black/15 px-3 py-1.5">ver comprovante ↗</a> : <StatusTag tone="wait">sem comprovante</StatusTag>}
                {m.note ? <span className="text-black/70">“{String(m.note)}”</span> : null}
                {m.status === "APROVADA" && <StatusTag tone="ok">{m.in_ranking ? "aprovada · no ranking" : "aprovada · só no perfil"}</StatusTag>}
                {m.status === "RECUSADA" && <StatusTag tone="bad">recusada{m.review_note ? `: ${m.review_note}` : ""}</StatusTag>}
              </div>
              {fila === "EM_CONFERENCIA" && (
                <div className="grid gap-3 border-t border-black/5 bg-black/[0.015] px-5 py-4 md:grid-cols-2">
                  <form action={approveMarkAction} className="space-y-2">
                    <input type="hidden" name="id" value={String(m.id)} /><input type="hidden" name="athleteId" value={String(m.athlete_id)} />
                    <label className="block"><span className="text-xs font-medium text-black/60">nome oficial da prova (ajuste se precisar)</span><input name="eventName" defaultValue={String(m.event_name)} disabled={!allowed} className="mt-1 h-10 w-full rounded-lg border border-black/15 bg-white px-2.5 text-sm" /></label>
                    <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="inRanking" value="1" defaultChecked disabled={!allowed} className="size-4 accent-black" /> entra no ranking do Brasil</label>
                    <button disabled={!allowed} className="h-10 rounded-lg bg-black px-4 text-sm font-semibold text-white disabled:opacity-40">aprovar marca</button>
                  </form>
                  <form action={rejectMarkAction} className="space-y-2">
                    <input type="hidden" name="id" value={String(m.id)} /><input type="hidden" name="athleteId" value={String(m.athlete_id)} />
                    <label className="block"><span className="text-xs font-medium text-black/60">motivo (o corredor recebe)</span><input name="note" required minLength={5} disabled={!allowed} placeholder="ex.: comprovante não mostra o tempo" className="mt-1 h-10 w-full rounded-lg border border-black/15 bg-white px-2.5 text-sm" /></label>
                    <button disabled={!allowed} className="h-10 rounded-lg border border-red-200 bg-red-50 px-4 text-sm font-semibold text-red-700 disabled:opacity-40">recusar</button>
                  </form>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
