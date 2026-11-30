import Link from "next/link";
import { CalendarDays } from "lucide-react";
import { requireStaff } from "@/features/admin/access";
import { can } from "@/features/admin/roles";
import { PageTitle } from "@/features/admin/ui";
import { RacesNav, ReadOnlyNote } from "@/features/admin/RacesNav";
import { listGuideEntries } from "@/features/admin/races";
import { guideEntryAction } from "@/features/admin/race-actions";

export const metadata = { title: "Guia 2026" };
const CATS = [["MARATHON", "maratonas"], ["HALF_MARATHON", "meias"], ["10K", "10 km"], ["5K", "5 km"]] as const;

/** Editar o guia "as melhores corridas de rua do Brasil" (o que aparece em /eventos). */
export default async function Guia({ searchParams }: { searchParams: Promise<{ cat?: string }> }) {
  const staff = await requireStaff();
  const sp = await searchParams;
  const cat = CATS.find(([k]) => k === sp.cat)?.[0] ?? "MARATHON";
  const list = await listGuideEntries(cat);
  const allowed = can(staff.role, "races.edit");
  const inp = "h-10 w-full rounded-lg border border-black/15 bg-white px-2 text-sm";
  return (
    <>
      <PageTitle icon={CalendarDays} title="guia 2026." lead="As 20 melhores corridas de cada distância, como aparecem em Calendário. Mude e salve linha por linha." />
      <RacesNav current="/admin/corridas/guia" />
      <ReadOnlyNote demo={staff.demo} allowed={allowed} />
      <nav aria-label="Distância" className="flex flex-wrap gap-2">{CATS.map(([k, l]) => <Link key={k} href={`/admin/corridas/guia?cat=${k}`} aria-current={cat === k ? "page" : undefined} className={`flex h-11 items-center px-4 text-sm font-bold ${cat === k ? "rounded-lg bg-black text-white" : "rounded-xl border border-black/10 bg-white"}`}>{l}</Link>)}</nav>
      <ol className="space-y-3">
        {list.map((e) => (
          <li key={String(e.id)}>
            <form action={guideEntryAction} className="grid gap-2 rounded-xl border border-black/10 bg-white p-3 md:grid-cols-[3rem_2fr_1fr_4rem_5rem_auto] md:items-center">
              <input type="hidden" name="id" value={String(e.id)} />
              <span className="tabular-nums text-xl font-semibold text-black/60">{String(e.position)}º</span>
              <label><span className="sr-only">Nome</span><input name="label" defaultValue={String(e.label)} disabled={!allowed} className={inp} /></label>
              <label><span className="sr-only">Cidade</span><input name="city" defaultValue={String(e.city ?? "")} disabled={!allowed} className={inp} /></label>
              <label><span className="sr-only">UF</span><input name="state" maxLength={2} defaultValue={String(e.state ?? "").trim()} disabled={!allowed} className={inp} /></label>
              <label><span className="sr-only">Boa para recorde (1 a 5)</span><select name="rp" defaultValue={String(e.rp_rating ?? "")} disabled={!allowed} className={inp}><option value="">—</option>{[1, 2, 3, 4, 5].map((n) => <option key={n} value={n}>{"■".repeat(n)}</option>)}</select></label>
              <button disabled={!allowed} className="h-10 rounded-lg bg-black px-3 text-sm font-bold text-white disabled:opacity-40">salvar</button>
              <label className="md:col-span-4 md:col-start-2"><span className="sr-only">Destaque</span><input name="highlight" defaultValue={String(e.highlight ?? "")} placeholder="destaque" disabled={!allowed} className={inp} /></label>
              <label className="md:col-span-1"><span className="sr-only">Evento ligado</span><input name="eventSlug" defaultValue={String(e.event_slug ?? "")} placeholder="evento (identificador)" title={e.event_name ? `ligado a: ${e.event_name}` : "sem evento ligado"} disabled={!allowed} className={inp} /></label>
            </form>
          </li>
        ))}
      </ol>
    </>
  );
}
