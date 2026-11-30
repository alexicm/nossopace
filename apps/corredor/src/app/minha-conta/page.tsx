import Link from "next/link";
import { formatRaceTime } from "@trb/shared";
import { loadProfile } from "@/features/profile/loader";
import { ProfileHeader, ProfileTabs } from "@/features/profile/ProfileHeader";
import { Passport } from "@/features/results/Passport";
import { BestMarks } from "@/features/results/BestMarks";
import { Strip } from "@/components/paper/Paper";

export const dynamic = "force-dynamic";

const STATUS: Record<string, string> = { APPROVED: "validado", PENDING: "em análise", EVIDENCE_REQUESTED: "falta evidência", REJECTED: "não aprovado" };

export default async function Perfil() {
  const p = await loadProfile();
  const { identity, prefs } = p;
  const place = prefs.show_city && identity.city ? `${identity.city} · ${identity.uf}` : identity.city ? `${identity.city} · ${identity.uf}` : null;
  const approved = p.claims.filter((c) => c.status === "APPROVED");
  const others = p.claims.filter((c) => c.status !== "APPROVED");
  return (
    <div>
      <ProfileHeader name={identity.name} photoUrl={identity.hasPhoto ? `/api/photo/${identity.athleteId}` : null} registration={identity.registrationNumber} place={place} founder={identity.founderNumber} entryYear={identity.entryYear} stats={p.stats} />
      <ProfileTabs active="resultados" />
      <div className="mt-8 grid gap-10 xl:grid-cols-[1fr_340px]">
        <div className="space-y-8">
          {approved.length === 0 && others.length === 0 ? (
            <div className="grid gap-4 md:grid-cols-2">
              <EmptyCard title="ainda sem histórico?" text="Seus resultados oficiais podem já estar na base. Encontre, confirme com o número de peito e valide." href="/minha-conta/resultados" cta="Encontrar meus resultados" tone="bg-sun" />
              <EmptyCard title="guarde suas conquistas." text="Certificados, números de peito e comprovantes no seu arquivo privado. Também servem de evidência." href="/minha-conta/arquivos" cta="Abrir meu arquivo" tone="bg-paper" />
            </div>
          ) : (
            <section aria-labelledby="hist">
              <div className="flex items-baseline justify-between"><h2 id="hist" className="t-h2">histórico.</h2><Link href="/minha-conta/resultados" className="text-sm font-bold underline">encontrar mais</Link></div>
              <ol className="mt-4 divide-y divide-black/10 border-y border-black/10">
                {[...approved, ...others].map((c) => (
                  <li key={c.resultId} className="grid grid-cols-[auto_1fr_auto] items-center gap-4 py-4">
                    <span className="t-num w-16 text-center font-mono text-xs uppercase leading-tight">{c.date ? new Date(c.date + "T12:00").toLocaleDateString("pt-BR", { day: "2-digit", month: "short" }) : "—"}<br />{c.year}</span>
                    <div><p className="font-bold">{c.event}</p><p className="text-sm text-black/70">{c.distance} · {c.name}</p></div>
                    <div className="text-right"><p className="t-num text-xl font-black italic">{formatRaceTime(c.timeMs)}</p><p className={`inline-block px-2 font-mono text-[11px] uppercase ${c.status === "APPROVED" ? "bg-acid" : c.status === "REJECTED" ? "bg-black/10" : "bg-sun"}`}>{STATUS[c.status] ?? c.status}</p></div>
                  </li>
                ))}
              </ol>
            </section>
          )}
          <div className="grid gap-4 md:grid-cols-2">
            <EmptyCard title="próxima prova?" text="O calendário nacional abre com provas confirmadas pelas organizações." cta="Em breve" tone="bg-white border border-black" />
            <EmptyCard title="desafios." text="Metas pessoais com regras públicas, como completar as quatro distâncias no ano." cta="Em breve" tone="bg-white border border-black" />
          </div>
          <p className="text-xs text-black/70">Convite pessoal: <span className="font-mono">/cadastro?convite={p.profile.invite_code}</span> · sem recompensas ou vantagens.</p>
        </div>
        <aside className="space-y-10">
          <section aria-labelledby="pass" className="border-2 border-black bg-paper p-5">
            <p className="t-label">conquistas</p>
            <h2 id="pass" className="text-2xl font-black italic">meu percurso.</h2>
            <div className="mt-4"><Passport badges={p.badges} compact /></div>
            <Link href="/minha-conta/conquistas" className="mt-4 inline-block text-sm font-bold underline">ver regras de cada carimbo</Link>
          </section>
          <section aria-labelledby="marks" className="border-2 border-black p-5">
            <p className="t-label">performance</p>
            <h2 id="marks" className="text-2xl font-black italic">minhas marcas.</h2>
            <div className="mt-4"><BestMarks marks={p.marks} /></div>
          </section>
        </aside>
      </div>
    </div>
  );
}

function EmptyCard({ title, text, href, cta, tone }: { title: string; text: string; href?: string; cta: string; tone: string }) {
  return (
    <div className={`flex flex-col justify-between gap-6 p-6 ${tone}`}>
      <div><p className="text-2xl font-black italic">{title}</p><p className="mt-2 font-serif text-black/80">{text}</p></div>
      {href ? <Link href={href} className="self-start"><Strip tone="white" rotate={-1.5}>{cta} →</Strip></Link> : <span className="self-start font-mono text-xs uppercase text-black/70">{cta}</span>}
    </div>
  );
}
