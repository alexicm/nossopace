import Link from "next/link";
import { Activity } from "lucide-react";
import { requireStaff } from "@/features/admin/access";
import { Empty, PageTitle, fmtDateTime } from "@/features/admin/ui";
import { ACTION_LABEL, listActivity } from "@/features/admin/quality";

export const metadata = { title: "Atividades" };
const GROUPS = [["", "tudo"], ["claim.", "pedidos “é meu”"], ["identity.", "carteirinhas"], ["lgpd.", "LGPD"], ["club.", "assessorias"], ["lead.", "empresas"], ["edition.", "corridas"], ["import.", "importações"], ["ranking.", "ranking"], ["staff.", "equipe"], ["admin.", "acessos ao painel"]] as const;

/** Quem fez o quê, quando. Nada some daqui. */
export default async function Atividades({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await requireStaff();
  const sp = await searchParams;
  const page = Math.max(1, Number(sp.p) || 1);
  const list = await listActivity({ who: sp.quem, what: sp.o, from: sp.desde, page });
  const qs = (p: number) => `/admin/atividades?${new URLSearchParams(Object.entries({ ...sp, p: String(p) }).filter(([, v]) => v) as [string, string][]).toString()}`;
  return (
    <>
      <PageTitle icon={Activity} title="atividades." lead="Tudo o que a equipe e o sistema fizeram, com data e hora. Serve para conferir e para desfazer com segurança." />
      <form className="grid grid-cols-2 gap-3 rounded-xl border border-black/10 bg-white p-4 md:grid-cols-4 md:items-end">
        <label><span className="text-xs font-medium text-black/60">quem</span><input name="quem" defaultValue={sp.quem ?? ""} placeholder="e-mail" className="rounded-lg mt-1 h-11 w-full rounded-lg border border-black/15 bg-white px-2" /></label>
        <label><span className="text-xs font-medium text-black/60">o quê</span><select name="o" defaultValue={sp.o ?? ""} className="rounded-lg mt-1 h-11 w-full rounded-lg border border-black/15 bg-white px-2">{GROUPS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label>
        <label><span className="text-xs font-medium text-black/60">desde</span><input name="desde" type="date" defaultValue={sp.desde ?? ""} className="rounded-lg mt-1 h-11 w-full rounded-lg border border-black/15 bg-white px-2" /></label>
        <button className="h-11 rounded-lg bg-black font-bold text-white">filtrar</button>
      </form>
      {list.length === 0 ? <Empty>Nada registrado com esse filtro.</Empty> : (
        <ol className="divide-y divide-black/10 rounded-xl border border-black/10 bg-white">
          {list.map((a) => (
            <li key={String(a.id)} className="flex flex-wrap items-baseline gap-x-3 gap-y-1 px-4 py-2 text-sm">
              <span className="font-mono text-xs">{fmtDateTime(String(a.created_at))}</span>
              <strong className="break-all">{String(a.actor_id ?? a.actor_type)}</strong>
              <span>{ACTION_LABEL[String(a.action)] ?? String(a.action)}</span>
              {a.entity_type === "profile" && a.entity_id ? <Link href={`/admin/corredores/${a.entity_id}`} className="text-xs underline">ver corredor</Link> : null}
              {a.entity_type === "running_club" && a.entity_id ? <Link href={`/admin/assessorias/${a.entity_id}`} className="text-xs underline">ver assessoria</Link> : null}
              {a.entity_type === "race_edition" && a.entity_id ? <Link href={`/admin/corridas/${a.entity_id}`} className="text-xs underline">ver corrida</Link> : null}
            </li>
          ))}
        </ol>
      )}
      <nav aria-label="Páginas" className="flex items-center gap-3">
        {page > 1 && <Link href={qs(page - 1)} className="rounded-xl border border-black/10 bg-white px-4 py-2 font-bold">← mais novas</Link>}
        {list.length === 100 && <Link href={qs(page + 1)} className="rounded-xl border border-black/10 bg-white px-4 py-2 font-bold">mais antigas →</Link>}
      </nav>
    </>
  );
}
