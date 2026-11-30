import Link from "next/link";
import { coverage, DISTANCES, editions, latestSnapshot } from "@/lib/queries";
import { Empty, fmtDate, fmtInt, Stat, Time } from "./_ui";

export const dynamic = "force-dynamic";

export default async function Home() {
  const [cov, eds] = await Promise.all([coverage(), editions()]);
  const podiums = await Promise.all(
    DISTANCES.flatMap((d) => (["f", "m"] as const).map(async (s) => ({ d, s, data: await latestSnapshot(`brasil-open-${d.key.toLowerCase()}-${s}`) }))),
  );

  return (
    <div className="space-y-12">
      <section className="pt-6">
        <p className="text-volt text-xs uppercase tracking-[0.2em]">Corrida de rua · Brasil</p>
        <h1 className="text-4xl md:text-5xl font-semibold tracking-tight mt-3 max-w-3xl">
          Cada resultado com origem. Cada ranking com metodologia.
        </h1>
        <form action="/busca" className="mt-8 flex max-w-2xl rounded-xl border border-line bg-panel focus-within:border-volt">
          <input name="q" placeholder="Busque um atleta ou uma prova" className="flex-1 bg-transparent px-4 py-3.5 outline-none placeholder:text-mute" aria-label="Buscar atleta ou prova" />
          <button className="px-5 text-sm font-medium text-volt-ink bg-volt rounded-r-xl">Buscar</button>
        </form>
      </section>

      <section aria-labelledby="cobertura">
        <div className="flex items-baseline justify-between">
          <h2 id="cobertura" className="text-sm text-mute uppercase tracking-wider">Cobertura real da base</h2>
          <Link href="/transparencia" className="text-xs text-mute hover:text-text">Como medimos →</Link>
        </div>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mt-3">
          <Stat label="Provas importadas" value={fmtInt(cov.events_imported)} hint={`${fmtInt(cov.events_known)} conhecidas`} />
          <Stat label="Resultados importados" value={fmtInt(cov.results_imported)} />
          <Stat label="Elegíveis para ranking" value={fmtInt(cov.results_eligible)} />
          <Stat label="Fontes" value={fmtInt(cov.sources)} hint={`Atualizado ${fmtDate(cov.lastUpdate)}`} />
        </div>
        <p className="text-xs text-mute mt-3">
          Não exibimos percentual de cobertura nacional: ainda não há um denominador confiável do total de provas do país.
        </p>
      </section>

      <section aria-labelledby="rankings">
        <h2 id="rankings" className="text-sm text-mute uppercase tracking-wider">Melhores marcas da base</h2>
        <div className="grid md:grid-cols-2 gap-3 mt-3">
          {podiums.map(({ d, s, data }) => (
            <Link key={`${d.key}-${s}`} href={`/ranking/${d.slug}?sexo=${s}`} className="rounded-xl border border-line bg-panel p-4 hover:border-volt/60 transition-colors">
              <div className="flex justify-between text-sm">
                <span className="font-medium">{d.label} · {s === "f" ? "Feminino" : "Masculino"}</span>
                <span className="text-mute text-xs">{data ? `${fmtInt(data.entries.length)} marcas` : "sem dados"}</span>
              </div>
              {data && data.entries.length ? (
                <ol className="mt-3 space-y-1.5 text-sm">
                  {data.entries.slice(0, 3).map((e) => (
                    <li key={String(e.result_id)} className="flex gap-3">
                      <span className="num text-mute w-4">{String(e.position)}</span>
                      <span className="flex-1 truncate">{String(e.display_name)}</span>
                      <Time ms={e.time_ms as number} basis={String(e.time_basis)} />
                    </li>
                  ))}
                </ol>
              ) : (
                <p className="text-xs text-mute mt-3">Nenhum resultado elegível nesta distância.</p>
              )}
            </Link>
          ))}
        </div>
      </section>

      <section aria-labelledby="recentes">
        <h2 id="recentes" className="text-sm text-mute uppercase tracking-wider">Provas na base</h2>
        {eds.length === 0 ? (
          <Empty>Nenhuma prova importada ainda.</Empty>
        ) : (
          <ul className="mt-3 divide-y divide-line rounded-xl border border-line bg-panel">
            {eds.map((e) => (
              <li key={String(e.id)}>
                <Link href={`/provas/${e.slug}/${e.year}`} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-3 hover:bg-panel-2">
                  <span className="font-medium">{e.edition_number ? `${e.edition_number}ª ` : ""}{String(e.name)}</span>
                  <span className="text-xs text-mute">{fmtDate(e.event_date)} · {String(e.city ?? "")} {String(e.state ?? "")}</span>
                  <span className="text-xs text-mute">{String(e.distances ?? "")}</span>
                  <span className="ml-auto num text-sm">{fmtInt(e.results)} resultados</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
