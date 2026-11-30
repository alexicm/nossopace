import Link from "next/link";
import { Flag } from "lucide-react";
import { requireStaff } from "@/features/admin/access";
import { Empty, PageTitle, StatusTag, fmtDate } from "@/features/admin/ui";
import { listClubs, KINDS, UFS } from "@/features/clubs/service";

export const metadata = { title: "Assessorias" };
const ST: Record<string, ["ok" | "wait" | "bad", string]> = { EM_ANALISE: ["wait", "em análise"], APROVADA: ["ok", "aprovada"], RECUSADA: ["bad", "recusada"] };
const LV: Record<string, string> = { CADASTRADA: "cadastrada", APROVADA: "aprovada", CNPJ_VERIFICADO: "CNPJ verificado" };

export default async function AdminAssessorias({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await requireStaff();
  const sp = await searchParams;
  const list = await listClubs({ status: sp.status, level: sp.nivel, uf: sp.uf, q: sp.q });
  const waiting = list.filter((c) => c.status === "EM_ANALISE").length;
  return (
    <>
      <PageTitle icon={Flag} title="assessorias." lead="Cadastros de assessorias, clubes e grupos. Confira, aprove ou peça ajuste." />
      <form className="grid grid-cols-2 gap-3 rounded-xl border border-black/10 bg-white p-4 md:grid-cols-5 md:items-end">
        <label className="col-span-2"><span className="text-xs font-medium text-black/60">procurar</span><input name="q" defaultValue={sp.q ?? ""} placeholder="nome, instagram ou cidade" className="rounded-lg mt-1 h-11 w-full rounded-lg border border-black/15 bg-white px-2" /></label>
        <label><span className="text-xs font-medium text-black/60">situação</span><select name="status" defaultValue={sp.status ?? ""} className="rounded-lg mt-1 h-11 w-full rounded-lg border border-black/15 bg-white px-2"><option value="">todas</option><option value="EM_ANALISE">em análise</option><option value="APROVADA">aprovadas</option><option value="RECUSADA">recusadas</option></select></label>
        <label><span className="text-xs font-medium text-black/60">nível</span><select name="nivel" defaultValue={sp.nivel ?? ""} className="rounded-lg mt-1 h-11 w-full rounded-lg border border-black/15 bg-white px-2"><option value="">todos</option>{Object.entries(LV).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label>
        <label><span className="text-xs font-medium text-black/60">estado</span><select name="uf" defaultValue={sp.uf ?? ""} className="rounded-lg mt-1 h-11 w-full rounded-lg border border-black/15 bg-white px-2"><option value="">todos</option>{UFS.map((u) => <option key={u}>{u}</option>)}</select></label>
        <button className="col-span-2 h-11 bg-black font-bold text-white md:col-span-5 md:justify-self-start md:px-8">filtrar</button>
      </form>
      <p className="font-mono text-sm">{list.length} assessoria(s){waiting ? ` · ${waiting} esperando você` : ""}</p>
      {list.length === 0 ? <Empty>Nenhuma assessoria com esse filtro.</Empty> : (
        <ul className="grid gap-3 md:grid-cols-2">
          {list.map((c) => {
            const st = ST[String(c.status)] ?? ST.EM_ANALISE!;
            return (
              <li key={String(c.id)}>
                <Link href={`/admin/assessorias/${c.id}`} className="block rounded-xl border border-black/10 bg-white p-4 transition-transform hover:border-black/25">
                  <div className="flex flex-wrap items-center gap-2"><StatusTag tone={st[0]}>{st[1]}</StatusTag><StatusTag tone={c.level === "CNPJ_VERIFICADO" ? "ok" : "mute"}>{LV[String(c.level)]}</StatusTag>{c.cnpj_status ? <StatusTag tone={c.cnpj_status === "ATIVA" ? "info" : "wait"}>CNPJ {c.cnpj_status === "ATIVA" ? "ativo" : "a conferir"}</StatusTag> : <StatusTag tone="mute">sem CNPJ</StatusTag>}</div>
                  <p className="mt-2 text-base font-semibold">{String(c.name)}</p>
                  <p className="text-sm">{KINDS[c.kind as keyof typeof KINDS]} · {String(c.city)}/{String(c.uf).trim()}{c.instagram ? ` · @${c.instagram}` : ""}{c.members_range ? ` · ${c.members_range} alunos` : ""}</p>
                  <p className="mt-1 font-mono text-xs text-black/70">desde {fmtDate(String(c.created_at))} · {Number(c.aliases)} nome(s) de equipe ligado(s)</p>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
