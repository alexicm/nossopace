import { CalendarDays } from "lucide-react";
import { requireStaff } from "@/features/admin/access";
import { can } from "@/features/admin/roles";
import { PageTitle, StatusTag, fmtDate } from "@/features/admin/ui";
import { RacesNav } from "@/features/admin/RacesNav";
import { POLICY, listSources } from "@/features/admin/races";
import { sourcePolicyAction } from "@/features/admin/race-actions";

export const metadata = { title: "Fontes de dados" };

/** De onde os resultados podem vir. Mudar a política é decisão do DONO (termos de uso, contrato, autorização). */
export default async function Fontes() {
  const staff = await requireStaff();
  const allowed = can(staff.role, "sources.policy");
  const list = await listSources();
  return (
    <>
      <PageTitle icon={CalendarDays} title="fontes de dados." lead="Quem publica resultados e o que podemos fazer com cada um. Proibido = nunca coletar." />
      <RacesNav current="/admin/corridas/fontes" />
      {!allowed && <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900">Só o dono muda a política de uma fonte.</p>}
      <ul className="space-y-3">
        {list.map((s) => {
          const p = POLICY[String(s.collection_policy)] ?? (["?", "mute"] as const);
          return (
            <li key={String(s.id)} className="rounded-xl border border-black/10 bg-white p-4">
              <div className="flex flex-wrap items-center gap-2"><StatusTag tone={p[1]}>{p[0]}</StatusTag><span className="text-base font-semibold">{String(s.name)}</span><span className="font-mono text-xs text-black/70">{String(s.kind)}</span></div>
              {s.policy_reason ? <p className="mt-1 text-sm">{String(s.policy_reason)}</p> : null}
              <p className="mt-1 text-xs text-black/70">{s.policy_evidence_url ? <a href={String(s.policy_evidence_url)} target="_blank" rel="noopener noreferrer" className="underline">evidência ↗</a> : "sem evidência registrada"} · revisada em {fmtDate(s.policy_reviewed_at as string)}</p>
              {allowed && (
                <form action={sourcePolicyAction} className="mt-3 flex flex-wrap gap-2">
                  <input type="hidden" name="id" value={String(s.id)} />
                  <label><span className="sr-only">Nova política</span><select name="policy" defaultValue={String(s.collection_policy)} className="h-10 rounded-lg border border-black/15 px-2 text-sm">{Object.entries(POLICY).map(([k, [l]]) => <option key={k} value={k}>{l}</option>)}</select></label>
                  <label className="min-w-0 flex-1"><span className="sr-only">Motivo</span><input name="reason" placeholder="motivo (termos, contrato, autorização…)" className="rounded-lg h-10 w-full rounded-lg border border-black/15 px-2 text-sm" /></label>
                  <button className="h-10 rounded-lg bg-black px-3 text-sm font-bold text-white">mudar</button>
                </form>
              )}
            </li>
          );
        })}
      </ul>
    </>
  );
}
