import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { currentProfile, isAdmin } from "@/lib/server/auth";
import { db } from "@/lib/server/db";
import { pendingClaims } from "@/features/results/service";
import { reviewClaimAction } from "@/features/results/actions";

export const metadata: Metadata = { title: "Admin", robots: { index: false } };
export const dynamic = "force-dynamic";

/** Painel administrativo inicial: clareza operacional, sem animação. Acesso por ADMIN_EMAILS (RBAC simples). */
export default async function Admin() {
  const p = await currentProfile();
  if (!(await isAdmin(p))) notFound();
  const d = await db();
  await d.query(`insert into audit_logs (actor_type, actor_id, action, entity_type) values ('user',$1,'admin.view','admin')`, [p!.id]);
  const [k] = await d.query<Record<string, number>>(`select
      (select count(*)::int from profiles) accounts,
      (select count(*)::int from profiles where status='ONBOARDING') onboarding,
      (select count(*)::int from athlete_identities) identities,
      (select issued from founder_counter) founders,
      (select count(*)::int from sponsor_leads) leads,
      (select count(*)::int from privacy_requests where status='OPEN') privacy_open`);
  const funnel = await d.query<{ name: string; n: number }>(`select name, count(*)::int n from analytics_events where created_at > now() - interval '30 days' group by name order by n desc`);
  const steps = await d.query<{ step: string; n: number }>(`select props->>'step' step, count(*)::int n from analytics_events where name='registration_step_completed' group by 1 order by 1`);
  const byUf = await d.query<{ uf: string; n: number }>(`select uf, count(*)::int n from athlete_locations group by uf having count(*) >= 1 order by n desc`);
  const leads = await d.query<Record<string, unknown>>(`select company, contact_name, company_size, interest, status, created_at::text created_at from sponsor_leads order by created_at desc limit 50`);
  const recent = await d.query<Record<string, unknown>>(`select a.display_name, i.registration_number, i.founder_number, l.uf, i.issued_at::text issued_at from athlete_identities i join athletes a on a.id=i.athlete_id left join athlete_locations l on l.athlete_id=a.id order by i.issued_at desc limit 30`);
  const claims = await pendingClaims();
  const box = "border border-black/15 p-4";
  return (
    <main className="mx-auto max-w-6xl space-y-10 p-6 font-sans text-sm">
      <div className="flex items-baseline justify-between"><h1 className="text-2xl font-black">admin</h1><Link href="/" className="underline">site</Link></div>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-6">
        {Object.entries(k!).map(([key, v]) => <div key={key} className={box}><p className="text-mute">{key}</p><p className="t-num text-2xl font-bold">{v}</p></div>)}
      </div>
      <div className="grid gap-6 md:grid-cols-3">
        <section className={box}><h2 className="font-bold">conversão por etapa</h2><ul className="mt-2 space-y-1">{steps.map((s) => <li key={s.step} className="flex justify-between"><span>etapa {s.step}</span><span className="t-num">{s.n}</span></li>)}</ul></section>
        <section className={box}><h2 className="font-bold">eventos (30 dias)</h2><ul className="mt-2 space-y-1">{funnel.map((f) => <li key={f.name} className="flex justify-between"><span>{f.name}</span><span className="t-num">{f.n}</span></li>)}</ul></section>
        <section className={box}><h2 className="font-bold">identidades por UF (agregado)</h2><ul className="mt-2 space-y-1">{byUf.map((u) => <li key={u.uf} className="flex justify-between"><span>{u.uf}</span><span className="t-num">{u.n}</span></li>)}</ul></section>
      </div>
      <section className={box}><h2 className="font-bold">reivindicações de resultados · {claims.length} em análise</h2>
        <p className="mt-1 text-xs text-mute">Aprovar vincula o resultado à identidade (reversível pela auditoria). Exija evidência quando o peito não conferir ou o nome divergir.</p>
        <table className="mt-2 w-full"><thead className="text-left text-mute"><tr><th>atleta</th><th>resultado</th><th>evidência</th><th>decisão</th></tr></thead>
          <tbody>{claims.map((c) => { const ev = (c.evidence ?? {}) as { bibMatch?: boolean; nameSimilarity?: number; documentId?: string | null; note?: string | null }; return (
            <tr key={`${c.athlete_id}-${c.result_id}`} className="border-t border-black/10 align-top">
              <td className="py-2">{String(c.claimant)}<br /><span className="t-num text-mute">{String(c.registration_number)}</span></td>
              <td className="py-2">{String(c.result_name)}<br /><span className="text-mute">{String(c.event)} {String(c.year)} · {String(c.distance)} · peito {String(c.bib_number ?? "—")}</span></td>
              <td className="py-2">{ev.bibMatch ? "✅ peito confere" : "⚠️ peito não confere"}<br />nome {Math.round((ev.nameSimilarity ?? 0) * 100)}%{ev.documentId ? " · comprovante anexado" : ""}{ev.note ? <><br /><em>{ev.note}</em></> : null}</td>
              <td className="py-2">
                <form action={reviewClaimAction} className="flex flex-wrap gap-1">
                  <input type="hidden" name="athleteId" value={String(c.athlete_id)} /><input type="hidden" name="resultId" value={String(c.result_id)} />
                  <input name="reason" placeholder="motivo" className="w-32 border border-black/20 px-1" />
                  <button name="decision" value="APPROVED" className="bg-black px-2 py-1 text-white">aprovar</button>
                  <button name="decision" value="REJECTED" className="border border-black px-2 py-1">rejeitar</button>
                </form>
              </td>
            </tr>); })}</tbody></table>
      </section>
      <section className={box}><h2 className="font-bold">identidades recentes</h2>
        <table className="mt-2 w-full"><thead className="text-left text-mute"><tr><th>nome</th><th>registro</th><th>fundador</th><th>UF</th><th>emissão</th></tr></thead>
          <tbody>{recent.map((r) => <tr key={String(r.registration_number)} className="border-t border-black/10"><td>{String(r.display_name)}</td><td className="t-num">{String(r.registration_number)}</td><td>{String(r.founder_number ?? "—")}</td><td>{String(r.uf ?? "—")}</td><td>{new Date(String(r.issued_at)).toLocaleString("pt-BR")}</td></tr>)}</tbody></table>
      </section>
      <section className={box}><h2 className="font-bold">leads comerciais</h2>
        <table className="mt-2 w-full"><thead className="text-left text-mute"><tr><th>empresa</th><th>contato</th><th>porte</th><th>interesse</th><th>status</th></tr></thead>
          <tbody>{leads.map((l, i) => <tr key={i} className="border-t border-black/10"><td>{String(l.company)}</td><td>{String(l.contact_name)}</td><td>{String(l.company_size ?? "—")}</td><td>{(l.interest as string[]).join(", ")}</td><td>{String(l.status)}</td></tr>)}</tbody></table>
      </section>
      <p className="text-xs text-mute">Documentos privados dos atletas não são acessíveis por este painel. Cada acesso ao admin fica registrado em audit_logs.</p>
    </main>
  );
}
