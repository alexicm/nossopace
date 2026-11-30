import Link from "next/link";
import { notFound } from "next/navigation";
import { CalendarDays } from "lucide-react";
import { requireStaff } from "@/features/admin/access";
import { can } from "@/features/admin/roles";
import { PageTitle, Panel, StatusTag, fmtDateTime } from "@/features/admin/ui";
import { RacesNav, ReadOnlyNote } from "@/features/admin/RacesNav";
import { EditionForm } from "@/features/admin/EditionForm";
import { getEdition, STD } from "@/features/admin/races";
import { addDistanceAction, publishAction } from "@/features/admin/race-actions";

export const metadata = { title: "Corrida" };

export default async function Edicao({ params }: { params: Promise<{ id: string }> }) {
  const staff = await requireStaff();
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const e = await getEdition(id);
  if (!e) notFound();
  const edit = can(staff.role, "races.edit");
  const pub = can(staff.role, "results.publish");
  const total = e.distances.reduce((a, d) => a + Number(d.results), 0);
  const btn = "h-11 px-4 text-sm font-semibold disabled:opacity-40";
  return (
    <>
      <Link href="/admin/corridas" className="text-sm font-bold underline">← todas as corridas</Link>
      <PageTitle icon={CalendarDays} title={`${String(e.event_name)} ${String(e.year)}.`} lead={`${total.toLocaleString("pt-BR")} resultados importados`}>
        {e.published ? <StatusTag tone="ok">no ranking</StatusTag> : <StatusTag tone="mute">fora do ranking</StatusTag>}
      </PageTitle>
      <RacesNav current="" />
      <ReadOnlyNote demo={staff.demo} allowed={edit || pub} />

      <Panel title={e.published ? "está no ranking." : "fora do ranking."}>
        <form action={publishAction} className="flex flex-wrap items-center gap-2">
          <input type="hidden" name="editionId" value={id} />
          <label className="min-w-0 flex-1"><span className="sr-only">Comentário</span><input name="comment" required={!!e.published} minLength={e.published ? 5 : undefined} placeholder={e.published ? "motivo para tirar do ranking (obrigatório)" : "comentário (ex.: autorização da cronometragem)"} disabled={!pub} className="rounded-lg h-11 w-full rounded-lg border border-black/15 px-2" /></label>
          {e.published
            ? <button name="publish" value="0" disabled={!pub} className={`${btn} rounded-lg border border-red-200 bg-red-50 text-red-700`}>tirar do ranking</button>
            : <button name="publish" value="1" disabled={!pub || total === 0} className={`${btn} bg-black text-white`}>publicar no ranking</button>}
        </form>
        {total === 0 && !e.published && <p className="mt-2 text-sm">Importe os resultados antes de publicar.</p>}
        {e.reviews.length > 0 && <ul className="mt-4 space-y-1 text-sm">{e.reviews.map((r, i) => <li key={i}><strong>{r.decision === "PUBLISH" ? "publicou" : r.decision === "UNPUBLISH" ? "tirou do ranking" : String(r.decision)}</strong> · {String(r.reviewer)} · {fmtDateTime(String(r.created_at))}{r.comment ? ` · “${r.comment}”` : ""}</li>)}</ul>}
      </Panel>

      <div className="grid gap-6 xl:grid-cols-2">
        <Panel title="distâncias.">
          <ul className="divide-y divide-black/10">{e.distances.map((d) => <li key={String(d.id)} className="flex justify-between py-2 text-sm"><span><strong>{String(d.label)}</strong>{d.standard_distance ? ` · ${STD[String(d.standard_distance)]}` : ""}</span><span className="t-num">{Number(d.results).toLocaleString("pt-BR")} resultados</span></li>)}</ul>
          {e.distances.length === 0 && <p className="text-sm text-black/70">Nenhuma distância ainda.</p>}
          <form action={addDistanceAction} className="mt-3 flex flex-wrap items-end gap-2">
            <input type="hidden" name="editionId" value={id} />
            <label><span className="text-xs font-medium text-black/60">distância</span><select name="std" disabled={!edit} className="rounded-lg mt-1 block h-11 rounded-lg border border-black/15 px-2"><option value="">outra</option>{Object.entries(STD).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label>
            <label><span className="text-xs font-medium text-black/60">nome (se outra)</span><input name="label" placeholder="ex.: 15 km" disabled={!edit} className="rounded-lg mt-1 block h-11 w-28 rounded-lg border border-black/15 px-2" /></label>
            <label><span className="text-xs font-medium text-black/60">km</span><input name="km" inputMode="decimal" placeholder="15" disabled={!edit} className="rounded-lg mt-1 block h-11 w-20 rounded-lg border border-black/15 px-2" /></label>
            <button disabled={!edit} className={`${btn} bg-black text-white`}>adicionar</button>
          </form>
        </Panel>
        <Panel title="importações." action={<Link href="/admin/corridas/importar" className="text-sm font-bold underline">importar arquivo →</Link>}>
          {e.jobs.length === 0 ? <p className="text-sm text-black/70">Nenhuma importação para esta corrida.</p> : <ul className="space-y-1 text-sm">{e.jobs.map((j) => <li key={String(j.id)}><Link href={`/admin/corridas/importacoes/${j.id}`} className="underline">{String(j.input_file_name ?? "importação")}</Link> · {String(j.status).toLowerCase()} · {fmtDateTime(String(j.created_at))}</li>)}</ul>}
        </Panel>
      </div>

      <h2 className="text-[15px] font-semibold">dados da corrida.</h2>
      <EditionForm e={e} disabled={!edit} />
    </>
  );
}
