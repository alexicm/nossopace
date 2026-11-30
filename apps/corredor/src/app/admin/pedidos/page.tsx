import Link from "next/link";
import { BadgeCheck } from "lucide-react";
import { requireStaff } from "@/features/admin/access";
import { can } from "@/features/admin/roles";
import { Empty, PageTitle, StatusTag, fmtDateTime } from "@/features/admin/ui";
import { claimQueue, type ClaimQueue } from "@/features/results/service";
import { reviewClaimAction } from "@/features/results/actions";
import { formatRaceTime } from "@trb/shared";

export const metadata = { title: "Pedidos “é meu”" };

const TABS: { k: ClaimQueue; label: string }[] = [
  { k: "conferir", label: "para conferir" },
  { k: "comprovante", label: "esperando comprovante" },
  { k: "decididos", label: "já decididos" },
];

/** Pedidos "é meu": o corredor diz que um resultado é dele; a equipe confere e decide. */
export default async function Pedidos({ searchParams }: { searchParams: Promise<{ fila?: string }> }) {
  const staff = await requireStaff();
  const sp = await searchParams;
  const fila = (TABS.find((t) => t.k === sp.fila)?.k ?? "conferir") as ClaimQueue;
  const [list, counts] = await Promise.all([claimQueue(fila), Promise.all(TABS.map((t) => claimQueue(t.k).then((x) => x.length)))]);
  const allowed = can(staff.role, "claims.review");

  return (
    <>
      <PageTitle icon={BadgeCheck} title="pedidos “é meu”." lead="O corredor diz que um resultado é dele. Confira o número de peito e o nome, e decida." />
      <nav aria-label="Filas" className="flex flex-wrap gap-2">
        {TABS.map((t, i) => (
          <Link key={t.k} href={`/admin/pedidos?fila=${t.k}`} aria-current={fila === t.k ? "page" : undefined}
            className={`flex h-11 items-center gap-2 px-4 text-sm font-bold ${fila === t.k ? "rounded-lg bg-black text-white" : "rounded-xl border border-black/10 bg-white"}`}>
            {t.label} <span className="t-num font-mono">{counts[i]}</span>
          </Link>
        ))}
      </nav>
      {!allowed && <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900">{staff.demo ? "Painel de exemplo: você vê a fila, mas os botões não funcionam." : "Seu papel só permite ver esta fila."}</p>}

      {list.length === 0 ? <Empty>Nenhum pedido nesta fila. Tudo em dia!</Empty> : (
        <ul className="space-y-4">
          {list.map((c) => {
            const ev = (c.evidence ?? {}) as { bib?: string; bibMatch?: boolean; nameSimilarity?: number; documentId?: string | null; note?: string | null; review?: string };
            const sim = Math.round((ev.nameSimilarity ?? 0) * 100);
            const t = (c.official_time_ms ?? c.gross_time_ms ?? c.net_time_ms ?? c.reported_time_ms) as number | null;
            const st = String(c.status);
            return (
              <li key={`${c.athlete_id}-${c.result_id}`} data-claim className="rounded-xl border border-black/10 bg-white">
                <div className="grid gap-4 p-5 md:grid-cols-2">
                  <div>
                    <p className="text-xs font-medium text-black/60">quem pediu</p>
                    <p className="text-base font-semibold">{String(c.claimant)}</p>
                    <p className="t-num font-mono text-xs">carteirinha {String(c.registration_number)} · pediu em {fmtDateTime(String(c.created_at))}</p>
                  </div>
                  <div>
                    <p className="text-xs font-medium text-black/60">o resultado</p>
                    <p className="text-base font-semibold">{String(c.result_name)}</p>
                    <p className="text-sm">{String(c.event)} {String(c.year)} · {String(c.distance)} · <strong className="t-num">{formatRaceTime(t)}</strong></p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2 border-t border-black/10 px-5 py-3">
                  {ev.bibMatch ? <StatusTag tone="ok">número de peito bate</StatusTag> : <StatusTag tone="bad">peito não bate (informou {ev.bib ?? "—"})</StatusTag>}
                  <StatusTag tone={sim >= 80 ? "ok" : sim >= 60 ? "wait" : "bad"}>nome {sim}% parecido</StatusTag>
                  {ev.documentId ? <StatusTag tone="info">mandou comprovante</StatusTag> : <StatusTag tone="mute">sem comprovante</StatusTag>}
                  {st === "APPROVED" && <StatusTag tone="ok">aprovado</StatusTag>}
                  {st === "REJECTED" && <StatusTag tone="bad">recusado</StatusTag>}
                  {ev.note && <span className="text-sm italic">“{ev.note}”</span>}
                  {ev.review && <span className="text-sm text-black/70">decisão: {ev.review}</span>}
                </div>
                {fila !== "decididos" && (
                  <form action={reviewClaimAction} className="flex flex-wrap items-center gap-2 border-t border-black/10 bg-offwhite px-5 py-3">
                    <input type="hidden" name="athleteId" value={String(c.athlete_id)} />
                    <input type="hidden" name="resultId" value={String(c.result_id)} />
                    <label className="min-w-0 flex-1"><span className="sr-only">Motivo ou recado</span>
                      <input name="reason" placeholder="motivo ou recado (vai no e-mail)" disabled={!allowed} className="rounded-lg h-11 w-full border border-black/30 bg-white px-3 text-sm" />
                    </label>
                    <button name="decision" value="APPROVED" disabled={!allowed} className="h-11 rounded-lg bg-black px-4 text-sm font-bold text-white disabled:opacity-40">aprovar</button>
                    <button name="decision" value="EVIDENCE_REQUESTED" disabled={!allowed} className="h-11 rounded-lg border border-amber-300 bg-amber-50 text-amber-900 px-4 text-sm font-semibold disabled:opacity-40">pedir comprovante</button>
                    <button name="decision" value="REJECTED" disabled={!allowed} className="h-11 rounded-xl border border-black/10 bg-white px-4 text-sm font-semibold disabled:opacity-40">recusar</button>
                  </form>
                )}
              </li>
            );
          })}
        </ul>
      )}
      <p className="text-xs text-black/70">Aprovar liga o resultado à carteirinha (dá para desfazer pelo registro de atividades). O corredor recebe um e-mail em cada decisão.</p>
    </>
  );
}
