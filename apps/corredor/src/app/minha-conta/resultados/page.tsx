import { formatRaceTime } from "@trb/shared";
import { loadProfile } from "@/features/profile/loader";
import { ClaimFinder } from "@/features/results/ClaimFinder";
import { WithdrawButton } from "@/features/results/WithdrawButton";
import { ReportMarkForm } from "@/features/marks/ReportMarkForm";
import { MARK_DIST, myReportedMarks } from "@/features/marks/service";

export const dynamic = "force-dynamic";
const STATUS: Record<string, string> = { APPROVED: "conferido ✓", PENDING: "conferindo", EVIDENCE_REQUESTED: "falta comprovante", REJECTED: "não aprovado" };

export default async function Resultados() {
  const p = await loadProfile();
  const marks = await myReportedMarks(p.identity.athleteId);
  return (
    <div className="space-y-12">
      <div>
        <div><p className="t-label">minhas marcas</p><h1 className="t-h1">coloque suas melhores marcas.</h1></div>
        <p className="mt-3 max-w-2xl font-serif text-lg text-black/80">1. Procure seu nome nos resultados. 2. Toque em “é meu”. 3. Não achou a prova? Cadastre a prova e o seu tempo logo abaixo. Nossa equipe confere e a marca entra no seu perfil e no ranking.</p>
        <p className="mt-2 font-mono text-xs uppercase text-black/70">só juntamos uma corrida ao seu perfil depois de conferir</p>
      </div>
      <section aria-labelledby="busca" className="border-2 border-black p-6">
        <h2 id="busca" className="sr-only">Buscar resultados</h2>
        <ClaimFinder defaultName={p.identity.name} documents={p.docs} />
      </section>
      <section aria-labelledby="nao-achou" className="space-y-4">
        <div><h2 id="nao-achou" className="t-h2">não achou sua prova?</h2><p className="mt-1 max-w-2xl text-lg">Cadastre a prova e o seu tempo. Fica “em conferência” até a equipe confirmar.</p></div>
        <ReportMarkForm docs={p.docs} />
        {marks.length > 0 && (
          <ul aria-label="Marcas que você cadastrou" className="divide-y divide-black/10 border-y border-black/10">
            {marks.map((m) => (
              <li key={String(m.id)} className="flex flex-wrap items-center justify-between gap-2 py-3">
                <div><p className="font-bold">{String(m.event_name)} · {MARK_DIST[m.distance as keyof typeof MARK_DIST] ?? String(m.distance)}{m.distance === "OUTRA" && m.distance_km ? ` (${m.distance_km} km)` : ""}</p>
                  <p className="text-sm text-black/70">{new Date(String(m.event_date) + "T12:00").toLocaleDateString("pt-BR")}{m.city ? ` · ${m.city}` : ""} · <span className="t-num">{formatRaceTime(Number(m.time_ms))}</span>{m.review_note ? ` · recado: ${m.review_note}` : ""}</p></div>
                <span className={`px-2 py-1 font-mono text-xs uppercase ${m.status === "APROVADA" ? "bg-acid" : m.status === "RECUSADA" ? "bg-black/10" : "bg-sun"}`}>{m.status === "APROVADA" ? (m.in_ranking ? "conferida ✓ · no ranking" : "conferida ✓") : m.status === "RECUSADA" ? "não aprovada" : "em conferência"}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
      <section aria-labelledby="pedidos">
        <h2 id="pedidos" className="t-h2">pedidos que você fez.</h2>
        {p.claims.length === 0 ? <p className="mt-3 text-black/70">Você ainda não pediu nenhuma corrida.</p> : (
          <ul className="mt-4 divide-y divide-black/10 border-y border-black/10">
            {p.claims.map((c) => (
              <li key={c.resultId} className="grid gap-2 py-4 sm:grid-cols-[1fr_auto_auto] sm:items-center sm:gap-6">
                <div><p className="font-bold">{c.event} {c.year} · {c.distance}</p><p className="text-sm text-black/70">{c.name} · <span className="t-num">{formatRaceTime(c.timeMs)}</span>{c.bibMatch === false ? " · peito não conferiu" : c.bibMatch ? " · peito confere" : ""}</p></div>
                <span className={`self-start px-2 py-1 font-mono text-xs uppercase sm:self-auto ${c.status === "APPROVED" ? "bg-acid" : c.status === "REJECTED" ? "bg-black/10" : "bg-sun"}`}>{STATUS[c.status] ?? c.status}</span>
                {c.status !== "APPROVED" ? <WithdrawButton resultId={c.resultId} /> : <span />}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
