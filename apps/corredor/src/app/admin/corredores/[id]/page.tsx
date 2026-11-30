import Link from "next/link";
import { notFound } from "next/navigation";
import { Users } from "lucide-react";
import { requireStaff } from "@/features/admin/access";
import { can } from "@/features/admin/roles";
import { PageTitle, Panel, StatusTag, fmtDate, fmtDateTime } from "@/features/admin/ui";
import { ACCOUNT, getRunner, LGPD_STATUS, LGPD_TYPES } from "@/features/admin/runners";
import { renameRunnerAction, rotateTokenStaffAction, setIdentityStatusAction } from "@/features/admin/runner-actions";
import { formatRaceTime } from "@trb/shared";

export const metadata = { title: "Corredor" };
const CLAIM: Record<string, ["ok" | "wait" | "bad", string]> = { APPROVED: ["ok", "conferida"], PENDING: ["wait", "conferindo"], EVIDENCE_REQUESTED: ["wait", "falta comprovante"], REJECTED: ["bad", "recusada"] };

export default async function Corredor({ params }: { params: Promise<{ id: string }> }) {
  const staff = await requireStaff();
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const r = await getRunner(id);
  if (!r) notFound();
  const allowed = can(staff.role, "runners.manage");
  const st = ACCOUNT[String(r.status)] ?? (["mute", String(r.status)] as const);
  const row = (k: string, v: unknown) => <div className="grid grid-cols-[10rem_1fr] gap-2 border-b border-black/10 py-2 text-sm"><dt className="text-black/70">{k}</dt><dd className="font-bold">{v === null || v === undefined || v === "" ? "—" : String(v)}</dd></div>;
  const yes = (b: unknown) => (b ? "sim" : "não");
  const btn = "h-11 px-4 text-sm font-semibold disabled:opacity-40";
  return (
    <>
      <Link href="/admin/corredores" className="text-sm font-bold underline">← todos os corredores</Link>
      <PageTitle icon={Users} title={`${String(r.display_name ?? r.full_name ?? "sem nome")}.`} lead={`${String(r.email)} · conta criada em ${fmtDateTime(String(r.created_at))}`}>
        <div className="flex flex-wrap gap-2"><StatusTag tone={st[0]}>{st[1]}</StatusTag>{r.founder_number ? <StatusTag tone="ok">fundador nº {String(r.founder_number)}</StatusTag> : null}</div>
      </PageTitle>
      {!allowed && <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900">{staff.demo ? "Painel de exemplo: nada pode ser alterado." : "Seu papel só permite ver."}</p>}

      <div className="grid gap-6 xl:grid-cols-2">
        <Panel title="carteirinha.">
          <dl>{row("número", r.registration_number)}{row("situação", r.identity_status === "ACTIVE" ? "ativa" : r.identity_status === "SUSPENDED" ? "suspensa" : r.identity_status === "REVOKED" ? "cancelada" : null)}
            {row("desde", r.issued_at ? fmtDate(String(r.issued_at)) : null)}{row("cidade", r.city ? `${r.city}/${String(r.uf).trim()} · ${r.region}` : null)}
            {row("QR trocado em", r.token_revoked_at ? fmtDateTime(String(r.token_revoked_at)) : null)}{row("foto", yes(r.has_photo))}{row("documentos guardados", `${r.documents} (só a pessoa vê)`)}</dl>
          {r.registration_number ? (
            <div className="mt-4 space-y-3">
              <form action={setIdentityStatusAction} className="flex flex-wrap gap-2">
                <input type="hidden" name="profileId" value={id} />
                {r.identity_status === "SUSPENDED" ? (
                  <button name="status" value="ACTIVE" disabled={!allowed} className={`${btn} bg-black text-white`}>reativar carteirinha</button>
                ) : (
                  <>
                    <label className="min-w-0 flex-1"><span className="sr-only">Motivo da suspensão</span><input name="reason" required minLength={3} placeholder="motivo (obrigatório para suspender)" disabled={!allowed} className="rounded-lg h-11 w-full rounded-lg border border-black/15 px-2" /></label>
                    <button name="status" value="SUSPENDED" disabled={!allowed} className={`${btn} rounded-lg border border-red-200 bg-red-50 text-red-700`}>suspender carteirinha</button>
                  </>
                )}
              </form>
              <form action={rotateTokenStaffAction}><input type="hidden" name="profileId" value={id} /><button disabled={!allowed} className={`${btn} rounded-lg border border-black/15`}>trocar o QR (o antigo para de funcionar)</button></form>
              <form action={renameRunnerAction} className="flex gap-2"><input type="hidden" name="profileId" value={id} />
                <label className="min-w-0 flex-1"><span className="sr-only">Nome na carteirinha</span><input name="name" defaultValue={String(r.display_name ?? "")} disabled={!allowed} className="rounded-lg h-11 w-full rounded-lg border border-black/15 px-2" /></label>
                <button disabled={!allowed} className={`${btn} bg-black text-white`}>corrigir nome</button></form>
            </div>
          ) : <p className="mt-3 text-sm">Cadastro parado no passo {String(r.onboarding_step)} de 7: ainda sem carteirinha.</p>}
        </Panel>
        <Panel title="conta e privacidade.">
          <dl>{row("nome completo", r.full_name)}{row("nome na carteirinha", r.sport_name)}{row("CPF", r.cpf_last2 ? `•••.•••.•••-${r.cpf_last2} (só os 2 últimos)` : null)}{row("ano de nascimento", r.birth_year)}
            {row("perfil aberto", yes(r.public_profile))}{row("mostra foto", yes(r.show_photo))}{row("aparece no Google", yes(r.indexable))}{row("aceita novidades", yes(r.marketing_opt_in))}
            {row("distâncias", (r.distances as string[] | null)?.join(", "))}{row("nível", r.experience_level)}{row("assessoria", r.club_name)}{row("veio de", (r.acquisition as Record<string, string> | null)?.utm_source ?? "direto")}</dl>
          {r.slug && r.public_profile ? <a href={`/atleta/${r.slug}`} className="mt-3 inline-block font-bold underline">ver perfil público ↗</a> : null}
        </Panel>
      </div>

      <Panel title="corridas.">
        {r.claims.length === 0 ? <p className="text-black/70">Nenhum pedido “é meu” ainda.</p> : (
          <ul className="divide-y divide-black/10">{r.claims.map((c, i) => { const t = (c.official_time_ms ?? c.gross_time_ms ?? c.net_time_ms ?? c.reported_time_ms) as number | null; const s = CLAIM[String(c.status)] ?? CLAIM.PENDING!; return (
            <li key={i} className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm"><span><strong>{String(c.event)} {String(c.year)}</strong> · {String(c.distance)} · <span className="t-num">{formatRaceTime(t)}</span></span><StatusTag tone={s[0]}>{s[1]}</StatusTag></li>); })}</ul>
        )}
      </Panel>

      <div className="grid gap-6 xl:grid-cols-2">
        <Panel title="pedidos de dados (LGPD).">
          {r.lgpd.length === 0 ? <p className="text-black/70">Nenhum.</p> : <ul className="space-y-2">{r.lgpd.map((l) => <li key={String(l.id)} className="flex flex-wrap items-center gap-2 text-sm"><StatusTag tone={l.status === "DONE" ? "ok" : l.status === "REJECTED" ? "mute" : "wait"}>{LGPD_STATUS[l.status as keyof typeof LGPD_STATUS]}</StatusTag>{LGPD_TYPES[l.request_type as keyof typeof LGPD_TYPES]} · {fmtDate(String(l.created_at))} <Link href="/admin/lgpd" className="underline">abrir</Link></li>)}</ul>}
          <p className="mt-3 t-label">consentimentos</p>
          <ul className="mt-1 text-sm">{r.consents.map((c, i) => <li key={i}>{String(c.kind)} {String(c.version)}: {c.granted ? "aceitou" : "recusou"} · {fmtDate(String(c.created_at))}</li>)}</ul>
        </Panel>
        <Panel title="atividades.">
          {r.activity.length === 0 ? <p className="text-black/70">Nada registrado.</p> : <ul className="space-y-1 text-sm">{r.activity.map((a, i) => <li key={i} className="flex justify-between gap-3"><span><strong>{String(a.action)}</strong> · {String(a.actor_id ?? "sistema")}</span><span className="font-mono text-xs">{fmtDateTime(String(a.created_at))}</span></li>)}</ul>}
        </Panel>
      </div>
    </>
  );
}
