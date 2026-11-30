import Link from "next/link";
import { Building2 } from "lucide-react";
import { requireStaff } from "@/features/admin/access";
import { can } from "@/features/admin/roles";
import { PageTitle, StatusTag, fmtDate } from "@/features/admin/ui";
import { INTERESTS, LEAD_STATUS, listLeads, TRACKS } from "@/features/leads/service";
import { updateLeadAction } from "@/features/leads/actions";
import { maskCnpj } from "@/lib/cnpj";

export const metadata = { title: "Empresas" };
const COLS = Object.entries(LEAD_STATUS) as [keyof typeof LEAD_STATUS, string][];
const NEXT: Record<string, string | null> = { NEW: "CONTACTED", CONTACTED: "QUALIFIED", QUALIFIED: "CLOSED", CLOSED: null };

/** Empresas interessadas: quadro por etapa (novo → contatado → conversa boa → fechado). */
export default async function AdminEmpresas({ searchParams }: { searchParams: Promise<{ caminho?: string }> }) {
  const staff = await requireStaff();
  const sp = await searchParams;
  const track = sp.caminho === "parceria" || sp.caminho === "apoio_atletas" ? sp.caminho : undefined;
  const leads = await listLeads(track);
  const allowed = can(staff.role, "leads.manage");
  return (
    <>
      <PageTitle icon={Building2} title="empresas." lead="Empresas que querem conversar. Mova cada uma pelo quadro e anote o combinado." />
      <nav aria-label="Caminho" className="flex flex-wrap gap-2">
        {[["", "todas"], ["parceria", TRACKS.parceria], ["apoio_atletas", TRACKS.apoio_atletas]].map(([k, l]) => (
          <Link key={k} href={k ? `/admin/empresas?caminho=${k}` : "/admin/empresas"} aria-current={(track ?? "") === k ? "page" : undefined}
            className={`flex h-11 items-center px-4 text-sm font-bold ${(track ?? "") === k ? "rounded-lg bg-black text-white" : "rounded-xl border border-black/10 bg-white"}`}>{l}</Link>
        ))}
      </nav>
      {!allowed && <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900">{staff.demo ? "Painel de exemplo: nada pode ser alterado." : "Seu papel só permite ver."}</p>}
      <div className="grid gap-4 xl:grid-cols-4">
        {COLS.map(([st, label]) => {
          const col = leads.filter((l) => l.status === st);
          return (
            <section key={st} aria-label={label} className="min-w-0 rounded-xl border border-black/10 bg-white/60">
              <h2 className="flex items-center justify-between border-b border-black/10 bg-white px-3 py-2 font-semibold">{label}<span className="t-num font-mono text-sm not-italic">{col.length}</span></h2>
              <ul className="space-y-3 p-3">
                {col.length === 0 && <li className="text-sm text-black/60">—</li>}
                {col.map((l) => {
                  const cd = l.cnpj_data as { razao_social?: string; status?: string } | null;
                  return (
                    <li key={String(l.id)} data-lead className="border border-black/20 bg-white p-3 text-sm">
                      <div className="flex flex-wrap gap-1">{l.track === "apoio_atletas" ? <StatusTag tone="info">apoio a atletas</StatusTag> : <StatusTag tone="mute">parceria</StatusTag>}{l.cnpj ? <StatusTag tone={cd?.status === "ATIVA" ? "ok" : "wait"}>CNPJ</StatusTag> : null}</div>
                      <p className="mt-1 text-base font-semibold">{String(l.company)}</p>
                      <p>{String(l.contact_name)}{l.contact_role ? ` · ${l.contact_role}` : ""}</p>
                      <p className="break-all"><a href={`mailto:${l.email}`} className="underline">{String(l.email)}</a>{l.phone ? ` · ${l.phone}` : ""}</p>
                      {l.cnpj ? <p className="font-mono text-xs">{maskCnpj(String(l.cnpj))}{cd?.razao_social ? ` · ${cd.razao_social}` : ""}</p> : null}
                      {(l.interest as string[]).length > 0 && <p className="mt-1 text-xs">{(l.interest as string[]).map((i) => INTERESTS[i as keyof typeof INTERESTS] ?? i).join(" · ")}</p>}
                      {l.message ? <p className="mt-1 italic text-black/80">“{String(l.message)}”</p> : null}
                      <p className="mt-1 font-mono text-[11px] text-black/60">chegou {fmtDate(String(l.created_at))}{l.company_size ? ` · ${l.company_size} pessoas` : ""}{l.assigned_to ? ` · com ${l.assigned_to}` : ""}</p>
                      <form action={updateLeadAction} className="mt-2 space-y-2">
                        <input type="hidden" name="id" value={String(l.id)} />
                        <label className="block"><span className="sr-only">Anotação</span><textarea name="note" rows={2} defaultValue={(l.owner_note as string) ?? ""} placeholder="anotação da equipe" disabled={!allowed} className="w-full border border-black/25 p-1.5 text-sm" /></label>
                        <div className="flex flex-wrap gap-1">
                          <button name="status" value={st} disabled={!allowed} className="border border-black px-2 py-1 text-xs font-semibold disabled:opacity-40">salvar nota</button>
                          {NEXT[st] && <button name="status" value={NEXT[st]!} disabled={!allowed} className="bg-black px-2 py-1 text-xs font-bold text-white disabled:opacity-40">mover para “{LEAD_STATUS[NEXT[st] as keyof typeof LEAD_STATUS]}” →</button>}
                        </div>
                      </form>
                    </li>
                  );
                })}
              </ul>
            </section>
          );
        })}
      </div>
    </>
  );
}
