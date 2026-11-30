import Link from "next/link";
import { CalendarDays } from "lucide-react";
import { requireStaff } from "@/features/admin/access";
import { Empty, PageTitle, StatusTag, fmtDate } from "@/features/admin/ui";
import { RacesNav } from "@/features/admin/RacesNav";
import { EDITION_STATUS, listEditions } from "@/features/admin/races";

export const metadata = { title: "Corridas e resultados" };

export default async function Corridas({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await requireStaff();
  const sp = await searchParams;
  const list = await listEditions({ q: sp.q, pub: sp.pub, year: sp.ano, uf: sp.uf });
  return (
    <>
      <PageTitle icon={CalendarDays} title="corridas e resultados." lead="Cadastre corridas, importe resultados e decida o que entra no ranking." />
      <RacesNav current="/admin/corridas" />
      <form className="grid grid-cols-2 gap-3 rounded-xl border border-black/10 bg-white p-4 md:grid-cols-5 md:items-end">
        <label className="col-span-2"><span className="text-xs font-medium text-black/60">procurar</span><input name="q" defaultValue={sp.q ?? ""} placeholder="nome da corrida" className="rounded-lg mt-1 h-11 w-full rounded-lg border border-black/15 bg-white px-2" /></label>
        <label><span className="text-xs font-medium text-black/60">no ranking?</span><select name="pub" defaultValue={sp.pub ?? ""} className="rounded-lg mt-1 h-11 w-full rounded-lg border border-black/15 bg-white px-2"><option value="">todas</option><option value="1">publicadas</option><option value="0">fora do ranking</option></select></label>
        <label><span className="text-xs font-medium text-black/60">ano</span><input name="ano" type="number" defaultValue={sp.ano ?? ""} className="rounded-lg mt-1 h-11 w-full rounded-lg border border-black/15 bg-white px-2" /></label>
        <button className="h-11 rounded-lg bg-black font-bold text-white">filtrar</button>
      </form>
      {list.length === 0 ? <Empty>Nenhuma corrida com esse filtro.</Empty> : (
        <div className="overflow-x-auto rounded-xl border border-black/10 bg-white">
          <table className="w-full min-w-[760px] text-left text-sm">
            <caption className="sr-only">Corridas</caption>
            <thead className="border-b border-black/10 bg-black/[0.02] text-xs font-medium text-black/60"><tr><th className="px-3 py-2">corrida</th><th className="px-3 py-2">data</th><th className="px-3 py-2">local</th><th className="px-3 py-2">distâncias</th><th className="px-3 py-2 text-right">resultados</th><th className="px-3 py-2">ranking</th></tr></thead>
            <tbody>
              {list.map((e) => (
                <tr key={String(e.id)} className="border-b border-black/10">
                  <td className="px-3 py-2.5"><Link href={`/admin/corridas/${e.id}`} className="font-bold underline">{String(e.name)} {String(e.year)}</Link><span className="block text-xs text-black/70">{EDITION_STATUS[String(e.status)] ?? String(e.status)}</span></td>
                  <td className="px-3 py-2.5">{e.event_date ? fmtDate(String(e.event_date) + "T12:00") : "a confirmar"}</td>
                  <td className="px-3 py-2.5">{e.city ? `${e.city}/${String(e.uf ?? "").trim()}` : "—"}</td>
                  <td className="px-3 py-2.5 font-mono text-xs">{String(e.distances ?? "—")}</td>
                  <td className="t-num px-3 py-2.5 text-right">{Number(e.results).toLocaleString("pt-BR")}</td>
                  <td className="px-3 py-2.5">{e.published ? <StatusTag tone="ok">no ranking</StatusTag> : <StatusTag tone="mute">fora</StatusTag>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
