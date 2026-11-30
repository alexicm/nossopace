import Link from "next/link";
import { Users } from "lucide-react";
import { requireStaff } from "@/features/admin/access";
import { Empty, PageTitle, StatusTag, fmtDate } from "@/features/admin/ui";
import { ACCOUNT, listRunners, PAGE } from "@/features/admin/runners";
import { UFS } from "@/features/clubs/service";

export const metadata = { title: "Corredores" };

export default async function Corredores({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await requireStaff();
  const sp = await searchParams;
  const page = Math.max(1, Number(sp.p) || 1);
  const { total, rows } = await listRunners({ q: sp.q, status: sp.status, uf: sp.uf, founder: sp.fundador, page });
  const qs = (patch: Record<string, string | undefined>) => `/admin/corredores?${new URLSearchParams(Object.entries({ ...sp, ...patch }).filter(([, v]) => v) as [string, string][]).toString()}`;
  return (
    <>
      <PageTitle icon={Users} title="corredores." lead="Todas as contas. Procure por nome, e-mail ou número da carteirinha." />
      <form className="grid grid-cols-2 gap-3 border-2 border-black bg-white p-4 md:grid-cols-5 md:items-end">
        <label className="col-span-2"><span className="t-label">procurar</span><input name="q" defaultValue={sp.q ?? ""} placeholder="nome, e-mail ou número" className="mt-1 h-11 w-full border-b-2 border-black bg-transparent" /></label>
        <label><span className="t-label">situação</span><select name="status" defaultValue={sp.status ?? ""} className="mt-1 h-11 w-full border-b-2 border-black bg-transparent"><option value="">todas</option>{Object.entries(ACCOUNT).map(([k, [, l]]) => <option key={k} value={k}>{l}</option>)}</select></label>
        <label><span className="t-label">estado</span><select name="uf" defaultValue={sp.uf ?? ""} className="mt-1 h-11 w-full border-b-2 border-black bg-transparent"><option value="">todos</option>{UFS.map((u) => <option key={u}>{u}</option>)}</select></label>
        <label className="flex h-11 items-center gap-2 text-sm font-bold"><input type="checkbox" name="fundador" value="1" defaultChecked={sp.fundador === "1"} className="size-5 accent-black" /> só fundadores</label>
        <button className="col-span-2 h-11 bg-black font-bold text-white md:col-span-5 md:justify-self-start md:px-8">filtrar</button>
      </form>
      <p className="font-mono text-sm">{total.toLocaleString("pt-BR")} conta(s)</p>
      {rows.length === 0 ? <Empty>Ninguém com esse filtro.</Empty> : (
        <div className="overflow-x-auto border-2 border-black bg-white">
          <table className="w-full min-w-[720px] text-left text-sm">
            <caption className="sr-only">Corredores</caption>
            <thead className="bg-black font-mono text-xs uppercase text-white"><tr><th className="px-3 py-2">corredor</th><th className="px-3 py-2">carteirinha</th><th className="px-3 py-2">cidade</th><th className="px-3 py-2">situação</th><th className="px-3 py-2 text-right">corridas</th><th className="px-3 py-2">desde</th></tr></thead>
            <tbody>
              {rows.map((r) => {
                const st = ACCOUNT[String(r.status)] ?? (["mute", String(r.status)] as const);
                return (
                  <tr key={String(r.id)} className="border-b border-black/10">
                    <td className="px-3 py-2.5"><Link href={`/admin/corredores/${r.id}`} className="font-bold underline">{String(r.name ?? "(sem nome ainda)")}</Link><span className="block text-xs text-black/70">{String(r.email)}</span></td>
                    <td className="t-num px-3 py-2.5 font-mono text-xs">{r.registration_number ? String(r.registration_number) : "—"}{r.founder_number ? <span className="ml-1 bg-acid px-1 font-bold">fundador nº {String(r.founder_number)}</span> : null}</td>
                    <td className="px-3 py-2.5">{r.city ? `${r.city}/${String(r.uf).trim()}` : "—"}</td>
                    <td className="px-3 py-2.5"><StatusTag tone={st[0]}>{st[1]}</StatusTag>{r.status === "ONBOARDING" ? <span className="ml-1 font-mono text-[11px]">passo {String(r.onboarding_step)}/7</span> : null}</td>
                    <td className="t-num px-3 py-2.5 text-right">{Number(r.races)}</td>
                    <td className="px-3 py-2.5">{fmtDate(String(r.created_at))}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      {total > PAGE && (
        <nav aria-label="Páginas" className="flex items-center gap-3">
          {page > 1 && <Link href={qs({ p: String(page - 1) })} className="border-2 border-black bg-white px-4 py-2 font-bold">← anterior</Link>}
          <span className="font-mono text-sm">página {page} de {Math.ceil(total / PAGE)}</span>
          {page * PAGE < total && <Link href={qs({ p: String(page + 1) })} className="border-2 border-black bg-white px-4 py-2 font-bold">próxima →</Link>}
        </nav>
      )}
    </>
  );
}
