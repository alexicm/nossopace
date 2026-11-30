import { formatRaceTime } from "@trb/shared";
import { loadProfile } from "@/features/profile/loader";
import { ClaimFinder } from "@/features/results/ClaimFinder";
import { WithdrawButton } from "@/features/results/WithdrawButton";

export const dynamic = "force-dynamic";
const STATUS: Record<string, string> = { APPROVED: "conferido ✓", PENDING: "conferindo", EVIDENCE_REQUESTED: "falta comprovante", REJECTED: "não aprovado" };

export default async function Resultados() {
  const p = await loadProfile();
  return (
    <div className="space-y-12">
      <div>
        <div><p className="t-label">encontrar resultados</p><h1 className="t-h1">ache suas corridas.</h1></div>
        <p className="mt-3 max-w-2xl font-serif text-lg text-black/80">1. Procure seu nome. 2. Toque em “é meu” e informe o número de peito. 3. Nossa equipe confere e o tempo vai para o seu perfil.</p>
        <p className="mt-2 font-mono text-xs uppercase text-black/70">só juntamos uma corrida ao seu perfil depois de conferir</p>
      </div>
      <section aria-labelledby="busca" className="border-2 border-black p-6">
        <h2 id="busca" className="sr-only">Buscar resultados</h2>
        <ClaimFinder defaultName={p.identity.name} documents={p.docs} />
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
