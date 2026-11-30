import Link from "next/link";
import { ShieldCheck } from "lucide-react";
import { requireStaff } from "@/features/admin/access";
import { can } from "@/features/admin/roles";
import { Empty, PageTitle, StatusTag, fmtDate } from "@/features/admin/ui";
import { LGPD_DAYS, LGPD_STATUS, LGPD_TYPES, listPrivacyRequests } from "@/features/admin/runners";
import { anonymizeAction, privacyRequestAction } from "@/features/admin/runner-actions";

export const metadata = { title: "Pedidos de dados (LGPD)" };

/** Pedidos de titulares (LGPD): prazo de 15 dias, cada resposta fica registrada. */
export default async function Lgpd({ searchParams }: { searchParams: Promise<{ ver?: string }> }) {
  const staff = await requireStaff();
  const done = (await searchParams).ver === "concluidos";
  const list = await listPrivacyRequests(done);
  const allowed = can(staff.role, "lgpd.manage");
  const btn = "h-11 px-3 text-sm font-semibold disabled:opacity-40";
  return (
    <>
      <PageTitle icon={ShieldCheck} title="pedidos de dados." lead={`Pessoas pedindo para ver, corrigir, levar ou apagar os próprios dados. A lei dá ${LGPD_DAYS} dias para responder.`} />
      <nav aria-label="Filas" className="flex gap-2">
        <Link href="/admin/lgpd" aria-current={!done ? "page" : undefined} className={`flex h-11 items-center px-4 text-sm font-bold ${!done ? "rounded-lg bg-black text-white" : "rounded-xl border border-black/10 bg-white"}`}>em aberto</Link>
        <Link href="/admin/lgpd?ver=concluidos" aria-current={done ? "page" : undefined} className={`flex h-11 items-center px-4 text-sm font-bold ${done ? "rounded-lg bg-black text-white" : "rounded-xl border border-black/10 bg-white"}`}>concluídos</Link>
      </nav>
      {!allowed && <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900">{staff.demo ? "Painel de exemplo: nada pode ser alterado." : "Seu papel só permite ver."}</p>}
      {list.length === 0 ? <Empty>{done ? "Nenhum pedido concluído ainda." : "Nenhum pedido em aberto. Tudo em dia!"}</Empty> : (
        <ul className="space-y-4">
          {list.map((r) => {
            const left = LGPD_DAYS - Math.floor((Date.now() - new Date(String(r.created_at)).getTime()) / 86_400_000);
            const removal = r.request_type === "removal";
            return (
              <li key={String(r.id)} data-lgpd className="rounded-xl border border-black/10 bg-white">
                <div className="flex flex-wrap items-start justify-between gap-3 p-5">
                  <div>
                    <p className="text-xs font-medium text-black/60">{LGPD_TYPES[r.request_type as keyof typeof LGPD_TYPES] ?? String(r.request_type)}</p>
                    <p className="text-base font-semibold">{r.profile_id ? <Link href={`/admin/corredores/${r.profile_id}`} className="underline">{String(r.name ?? r.email)}</Link> : String(r.subject_reference)}</p>
                    <p className="text-sm">pedido em {fmtDate(String(r.created_at))}{r.description ? ` · “${r.description}”` : ""}</p>
                    {r.resolution ? <p className="mt-1 text-sm"><strong>resposta:</strong> {String(r.resolution)}</p> : null}
                  </div>
                  <div className="flex flex-col items-end gap-1">
                    <StatusTag tone={r.status === "DONE" ? "ok" : r.status === "REJECTED" ? "mute" : "wait"}>{LGPD_STATUS[r.status as keyof typeof LGPD_STATUS]}</StatusTag>
                    {!done && <StatusTag tone={left <= 3 ? "bad" : left <= 7 ? "wait" : "info"}>{left > 0 ? `faltam ${left} dia(s)` : `atrasado ${-left} dia(s)`}</StatusTag>}
                  </div>
                </div>
                {!done && (
                  <div className="space-y-3 border-t border-black/10 bg-offwhite px-5 py-4">
                    <form action={privacyRequestAction} className="flex flex-wrap items-center gap-2">
                      <input type="hidden" name="requestId" value={String(r.id)} />
                      <label className="min-w-0 flex-1"><span className="sr-only">Resposta para a pessoa</span><input name="resolution" placeholder="o que foi feito (a pessoa recebe esta resposta)" disabled={!allowed} className="rounded-lg h-11 w-full rounded-lg border border-black/15 bg-white px-2" /></label>
                      {r.status === "OPEN" && <button name="status" value="IN_REVIEW" disabled={!allowed} className={`${btn} rounded-xl border border-black/10 bg-white`}>comecei</button>}
                      <button name="status" value="DONE" disabled={!allowed} className={`${btn} bg-black text-white`}>concluir</button>
                      <button name="status" value="REJECTED" disabled={!allowed} className={`${btn} rounded-xl border border-black/10 bg-white`}>recusar</button>
                    </form>
                    {removal && r.profile_id ? (
                      <form action={anonymizeAction} className="flex flex-wrap items-center gap-2 rounded-xl border border-red-200 bg-white p-3">
                        <input type="hidden" name="profileId" value={String(r.profile_id)} /><input type="hidden" name="requestId" value={String(r.id)} />
                        <p className="w-full text-sm"><strong>Apagar a conta de verdade:</strong> some nome, e-mail, CPF, foto, documentos e vínculos. O resultado oficial da corrida continua, sem ligação com a pessoa. Não dá para desfazer.</p>
                        <label><span className="sr-only">Digite EXCLUIR para confirmar</span><input name="confirm" placeholder="digite EXCLUIR" disabled={!allowed} className="rounded-lg h-11 w-40 rounded-lg border border-black/15 px-2 uppercase" /></label>
                        <button disabled={!allowed} className={`${btn} bg-red-600 text-white`}>apagar conta e concluir</button>
                      </form>
                    ) : null}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
