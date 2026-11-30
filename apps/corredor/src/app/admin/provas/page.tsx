import Link from "next/link";
import { Star } from "lucide-react";
import { requireStaff } from "@/features/admin/access";
import { can } from "@/features/admin/roles";
import { Empty, PageTitle, ReadOnly, StatusTag, fmtDate } from "@/features/admin/ui";
import { MONTHS, SCOPE, listFeatured } from "@/features/admin/featured";
import { featuredStatusAction } from "@/features/admin/featured-actions";
import { AiIntake, FeaturedEditor, type FeaturedValues } from "@/features/admin/FeaturedTools";
import { aiEnabled } from "@/lib/server/openai";

export const metadata = { title: "Provas do ano e do mês" };
export const maxDuration = 120; // leitura por IA

const where = (r: Record<string, unknown>) =>
  r.scope === "NACIONAL" ? "Brasil todo" : r.scope === "REGIONAL" ? `região ${r.region}` : r.scope === "ESTADUAL" ? `estado: ${String(r.uf).trim()}` : `${r.city}/${String(r.uf).trim()}`;
const DIST: Record<string, string> = { "5K": "5 km", "10K": "10 km", "15K": "15 km", "21K": "21 km", "42K": "42 km", ULTRA: "ultra", KIDS: "kids", OUTRA: "outra" };

/** Provas em destaque: do ANO e de cada MÊS, com alcance (Brasil, região, estado ou cidade). Cadastro manual ou por IA. */
export default async function Provas({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const staff = await requireStaff();
  const sp = await searchParams;
  const now = new Date();
  const year = Number(sp.ano) || now.getFullYear() + (now.getMonth() >= 10 ? 1 : 0);
  const month = sp.mes ? Number(sp.mes) : null;
  const allowed = can(staff.role, "races.edit");
  const [ofYear, ofMonth] = await Promise.all([listFeatured({ highlight: "ANO", year }), listFeatured({ highlight: "MES", year, month })]);
  const editing = sp.editar ? [...ofYear, ...ofMonth].find((r) => r.id === sp.editar) : null;
  const toValues = (r: Record<string, unknown>): FeaturedValues => ({
    title: String(r.title), highlight: r.highlight as "ANO" | "MES", year: Number(r.year), month: (r.month as number) ?? null, scope: String(r.scope),
    region: (r.region as string) ?? null, uf: r.uf ? String(r.uf).trim() : null, city: (r.city as string) ?? null, eventDate: (r.event_date_s as string) ?? null,
    distances: (r.distances as string[]) ?? [], organizer: (r.organizer as string) ?? null, registrationUrl: (r.registration_url as string) ?? null,
    website: (r.website as string) ?? null, description: (r.description as string) ?? null, status: String(r.status),
  });
  const qs = (p: Record<string, string | undefined>) => `/admin/provas?${new URLSearchParams(Object.entries({ ano: String(year), mes: sp.mes, ...p }).filter(([, v]) => v) as [string, string][]).toString()}`;

  const Card = ({ r }: { r: Record<string, unknown> }) => (
    <li className="rounded-xl border border-black/10 bg-white p-4">
      <div className="flex flex-wrap items-center gap-1.5">
        <StatusTag tone={r.status === "PUBLICADA" ? "ok" : "mute"}>{r.status === "PUBLICADA" ? "publicada" : "rascunho"}</StatusTag>
        <StatusTag tone="info">{where(r)}</StatusTag>
        {r.source === "ia" && <StatusTag tone="mute">lida pela IA</StatusTag>}
      </div>
      <p className="mt-2 text-base font-semibold">{String(r.title)}</p>
      <p className="text-sm text-black/60">{r.event_date_s ? fmtDate(`${r.event_date_s}T12:00`) : "data a confirmar"}{(r.distances as string[]).length ? ` · ${(r.distances as string[]).map((d) => DIST[d] ?? d).join(", ")}` : ""}{r.organizer ? ` · ${r.organizer}` : ""}</p>
      {r.description ? <p className="mt-1 text-sm text-black/70">{String(r.description)}</p> : null}
      <div className="mt-3 flex flex-wrap gap-2 text-sm">
        <Link href={qs({ editar: String(r.id) })} className="rounded-lg border border-black/15 px-3 py-1.5">editar</Link>
        <form action={featuredStatusAction}><input type="hidden" name="id" value={String(r.id)} />
          {r.status === "PUBLICADA"
            ? <button name="status" value="RASCUNHO" disabled={!allowed} className="rounded-lg border border-black/15 px-3 py-1.5 disabled:opacity-40">tirar do ar</button>
            : <button name="status" value="PUBLICADA" disabled={!allowed} className="rounded-lg bg-black px-3 py-1.5 text-white disabled:opacity-40">publicar</button>}
        </form>
        <form action={featuredStatusAction}><input type="hidden" name="id" value={String(r.id)} /><button name="status" value="ARQUIVADA" disabled={!allowed} className="rounded-lg px-3 py-1.5 text-black/60 hover:bg-black/[0.04] disabled:opacity-40">arquivar</button></form>
      </div>
    </li>
  );

  return (
    <>
      <PageTitle icon={Star} title="Provas do ano e do mês" lead="As provas em destaque. Cada uma diz onde acontece: no Brasil todo, numa região, num estado ou numa cidade." />
      {!allowed && <ReadOnly>{staff.demo ? "Painel de exemplo: nada pode ser alterado." : "Seu papel só permite ver."}</ReadOnly>}
      <nav aria-label="Ano" className="flex flex-wrap items-center gap-2 text-sm">
        {[year - 1, year, year + 1].map((y) => <Link key={y} href={`/admin/provas?ano=${y}`} aria-current={y === year ? "page" : undefined} className={`rounded-lg px-3 py-1.5 ${y === year ? "bg-black text-white" : "border border-black/15 bg-white"}`}>{y}</Link>)}
      </nav>

      {editing ? (
        <section className="space-y-2"><div className="flex items-center justify-between"><h2 className="text-[15px] font-semibold">Editar prova</h2><Link href={qs({ editar: undefined })} className="text-sm text-black/60 underline">fechar</Link></div>
          <FeaturedEditor initial={toValues(editing)} id={String(editing.id)} disabled={!allowed} /></section>
      ) : (
        <>
          <AiIntake year={year} disabled={!allowed} aiReady={aiEnabled()} />
          <details className="rounded-xl border border-black/10 bg-white p-5"><summary className="cursor-pointer text-[15px] font-semibold">Cadastrar à mão</summary>
            <div className="mt-4"><FeaturedEditor initial={{ title: "", highlight: "MES", year, month: month ?? now.getMonth() + 1, scope: "MUNICIPAL", region: null, uf: null, city: null, eventDate: null, distances: [], organizer: null, registrationUrl: null, website: null, description: null, status: "RASCUNHO" }} disabled={!allowed} /></div>
          </details>
        </>
      )}

      <section className="space-y-3">
        <h2 className="text-[15px] font-semibold">Provas do ano · {year} <span className="font-normal text-black/60">({ofYear.length})</span></h2>
        {ofYear.length ? <ul className="grid gap-3 md:grid-cols-2">{ofYear.map((r) => <Card key={String(r.id)} r={r} />)}</ul> : <Empty>Nenhuma prova do ano cadastrada para {year}.</Empty>}
      </section>
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-[15px] font-semibold">Provas do mês · {month ? MONTHS[month - 1] : "todos os meses"} <span className="font-normal text-black/60">({ofMonth.length})</span></h2>
          <nav aria-label="Mês" className="no-scrollbar flex gap-1 overflow-x-auto text-xs">
            <Link href={qs({ mes: undefined })} className={`rounded-md px-2 py-1 ${!month ? "bg-black text-white" : "border border-black/15 bg-white"}`}>todos</Link>
            {MONTHS.map((m, i) => <Link key={m} href={qs({ mes: String(i + 1) })} className={`rounded-md px-2 py-1 ${month === i + 1 ? "bg-black text-white" : "border border-black/15 bg-white"}`}>{m.slice(0, 3)}</Link>)}
          </nav>
        </div>
        {ofMonth.length ? <ul className="grid gap-3 md:grid-cols-2">{ofMonth.map((r) => <Card key={String(r.id)} r={r} />)}</ul> : <Empty>Nenhuma prova do mês aqui ainda.</Empty>}
      </section>
      <p className="text-xs text-black/60">Sobre os alcances: {Object.values(SCOPE).join(" · ")}. Cada leitura da IA fica registrada (texto, quantidade de imagens e custo) em Atividades.</p>
    </>
  );
}
