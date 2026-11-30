import { UserCog } from "lucide-react";
import { requireStaff } from "@/features/admin/access";
import { can, ROLE_HINT, ROLE_LABEL, ROLES } from "@/features/admin/roles";
import { PageTitle, Panel, StatusTag, fmtDate, fmtDateTime } from "@/features/admin/ui";
import { ReadOnlyNote } from "@/features/admin/RacesNav";
import { listStaff } from "@/features/admin/quality";
import { staffAction } from "@/features/admin/quality-actions";

export const metadata = { title: "Equipe" };

/** Quem entra no painel e o que cada um pode fazer. A pessoa entra com o próprio e-mail (código). */
export default async function Equipe() {
  const staff = await requireStaff();
  const allowed = can(staff.role, "team.manage");
  const { owners, members } = await listStaff();
  const roles = ROLES.filter((r) => r !== "owner" || staff.role === "owner");
  return (
    <>
      <PageTitle icon={UserCog} title="equipe." lead="Quem usa o painel. Cada pessoa entra com o próprio e-mail, por código, e só faz o que o papel permite." />
      <ReadOnlyNote demo={staff.demo} allowed={allowed} />
      <Panel title="papéis.">
        <ul className="grid gap-2 md:grid-cols-2">{ROLES.map((r) => <li key={r} className="border border-black/20 p-3 text-sm"><strong>{ROLE_LABEL[r]}</strong> · {ROLE_HINT[r]}</li>)}</ul>
      </Panel>
      <Panel title="chamar alguém.">
        <form action={staffAction} className="flex flex-wrap items-end gap-2">
          <label className="min-w-0 flex-1"><span className="text-xs font-medium text-black/60">e-mail</span><input name="email" type="email" required disabled={!allowed} className="rounded-lg mt-1 h-11 w-full rounded-lg border border-black/15 px-2" /></label>
          <label><span className="text-xs font-medium text-black/60">papel</span><select name="role" defaultValue="reviewer" disabled={!allowed} className="rounded-lg mt-1 block h-11 rounded-lg border border-black/15 px-2">{roles.map((r) => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}</select></label>
          <button disabled={!allowed} className="h-11 rounded-lg bg-black px-4 font-bold text-white disabled:opacity-40">dar acesso</button>
        </form>
        <p className="mt-2 text-xs text-black/70">A pessoa entra em /entrar com esse e-mail e o painel aparece. Não mandamos convite automático: avise você mesmo.</p>
      </Panel>
      <Panel title="quem tem acesso.">
        <ul className="divide-y divide-black/10">
          {owners.map((e) => <li key={e} className="flex flex-wrap items-center gap-2 py-2 text-sm"><strong className="break-all">{e}</strong><StatusTag tone="ok">dono</StatusTag><span className="text-xs text-black/70">definido na configuração do servidor (ADMIN_EMAILS)</span></li>)}
          {members.map((m) => (
            <li key={m.email} className="flex flex-wrap items-center gap-2 py-2 text-sm">
              <strong className="break-all">{m.email}</strong>
              {m.active ? <StatusTag tone="info">{ROLE_LABEL[m.role as keyof typeof ROLE_LABEL] ?? m.role}</StatusTag> : <StatusTag tone="mute">sem acesso</StatusTag>}
              <span className="text-xs text-black/70">desde {fmtDate(m.created_at)}{m.invited_by ? ` · por ${m.invited_by}` : ""}{m.last_seen ? ` · última ação ${fmtDateTime(m.last_seen)}` : ""}</span>
              <span className="ml-auto flex gap-1">
                <form action={staffAction} className="flex gap-1"><input type="hidden" name="email" value={m.email} />
                  <label><span className="sr-only">Papel de {m.email}</span><select name="role" defaultValue={m.role} disabled={!allowed} className="rounded-lg h-9 border border-black/30 px-1 text-xs">{roles.map((r) => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}</select></label>
                  <button disabled={!allowed} className="rounded-lg h-9 border border-black px-2 text-xs font-semibold disabled:opacity-40">{m.active ? "mudar" : "reativar"}</button></form>
                {m.active && <form action={staffAction}><input type="hidden" name="email" value={m.email} /><input type="hidden" name="op" value="deactivate" /><button disabled={!allowed} className="rounded-lg h-9 rounded-md border border-red-200 bg-red-50 px-2 text-xs text-red-700 font-semibold disabled:opacity-40">tirar acesso</button></form>}
              </span>
            </li>
          ))}
          {members.length === 0 && <li className="py-2 text-sm text-black/70">Ninguém além do dono ainda.</li>}
        </ul>
      </Panel>
    </>
  );
}
