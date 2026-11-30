import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { DISTANCES, latestSnapshot } from "@/lib/queries";
import { Badge, Empty, fmtDate, fmtInt, Time } from "../../_ui";

export const dynamic = "force-dynamic";

const REASONS: Record<string, string> = {
  classe_desconhecida: "Categoria não reconhecida (classe esportiva desconhecida)",
  "classe:OTHER_PARA": "Classe paralímpica (ranking próprio)",
  "classe:WHEELCHAIR": "Cadeirante (ranking próprio)",
  "classe:UNKNOWN": "Classe esportiva desconhecida",
  sem_tempo: "Sem tempo",
  sexo_desconhecido: "Sexo competitivo desconhecido",
  "regra:TIME_INVALID": "Tempo implausível (em revisão)",
  "regra:TIME_FASTER_THAN_WORLD_BEST": "Mais rápido que o recorde mundial (em revisão)",
  nao_e_melhor_marca_do_atleta: "Não é a melhor marca do atleta",
};

export async function generateMetadata({ params }: { params: Promise<{ distancia: string }> }): Promise<Metadata> {
  const { distancia } = await params;
  const d = DISTANCES.find((x) => x.slug === distancia);
  return { title: d ? `Ranking ${d.label}` : "Ranking", alternates: { canonical: `/ranking/${d?.slug ?? ""}` } };
}

export default async function RankingPage({ params, searchParams }: { params: Promise<{ distancia: string }>; searchParams: Promise<{ sexo?: string }> }) {
  const { distancia } = await params;
  const sexo = (await searchParams).sexo === "f" ? "f" : "m";
  const d = DISTANCES.find((x) => x.slug === distancia);
  if (!d) notFound();
  const data = await latestSnapshot(`brasil-open-${d.key.toLowerCase()}-${sexo}`);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-semibold tracking-tight">Ranking · {d.label}</h1>
        <p className="text-sm text-mute mt-1">Melhores marcas por resultado elegível, classe OPEN (corrida a pé). Cadeirantes e classes paralímpicas não se misturam.</p>
      </div>

      <div className="flex flex-wrap gap-2 text-sm" role="tablist" aria-label="Distância">
        {DISTANCES.map((x) => (
          <Link key={x.slug} href={`/ranking/${x.slug}?sexo=${sexo}`} className={`px-3 py-1.5 rounded-lg border ${x.slug === d.slug ? "border-volt text-volt" : "border-line text-mute hover:text-text"}`}>{x.label}</Link>
        ))}
        <span className="w-px bg-line mx-1" />
        {(["f", "m"] as const).map((s) => (
          <Link key={s} href={`/ranking/${d.slug}?sexo=${s}`} className={`px-3 py-1.5 rounded-lg border ${s === sexo ? "border-volt text-volt" : "border-line text-mute hover:text-text"}`}>{s === "f" ? "Feminino" : "Masculino"}</Link>
        ))}
      </div>

      {!data ? (
        <Empty>Ranking ainda não gerado. Rode <code className="num">pnpm worker rank</code>.</Empty>
      ) : (
        <>
          <aside className="rounded-xl border border-line bg-panel p-4 text-xs text-mute grid md:grid-cols-4 gap-3">
            <div><div className="text-text num text-lg">{fmtInt(data.snap.results_considered)}</div>resultados no recorte</div>
            <div><div className="text-text num text-lg">{fmtInt(data.snap.results_eligible)}</div>elegíveis</div>
            <div><div className="text-text num text-lg">{fmtInt((data.snap.coverage as { editions: number }).editions)}</div>provas consideradas</div>
            <div>
              <div className="text-text">Snapshot <span className="num">{String(data.snap.output_hash).slice(0, 12)}</span></div>
              regra {String(data.snap.rule_id)} v{String(data.snap.rule_version)} · gerado {fmtDate(data.snap.generated_at)}
            </div>
          </aside>
          <p className="text-xs text-warn">
            Cobertura limitada: este ranking reflete só as provas já importadas ({(data.snap.coverage as { events: string[] }).events.join(", ")}). Não representa o Brasil inteiro.
          </p>

          {data.entries.length === 0 ? (
            <Empty>Nenhuma marca elegível neste recorte.</Empty>
          ) : (
            <div className="overflow-x-auto rounded-xl border border-line">
              <table className="w-full text-sm">
                <thead className="bg-panel text-mute text-xs">
                  <tr className="text-left">
                    <th className="px-3 py-2 w-12">#</th><th className="px-3 py-2">Atleta</th><th className="px-3 py-2">Tempo</th>
                    <th className="px-3 py-2 hidden md:table-cell">Categoria</th><th className="px-3 py-2 hidden md:table-cell">Equipe</th>
                    <th className="px-3 py-2">Prova</th><th className="px-3 py-2 hidden lg:table-cell">Percurso</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {data.entries.map((e) => (
                    <tr key={String(e.result_id)} className="hover:bg-panel-2">
                      <td className="px-3 py-2 num text-mute">{String(e.position)}{e.tied ? "=" : ""}</td>
                      <td className="px-3 py-2">{String(e.display_name)}<div className="text-[11px] text-mute">{String(e.athlete_city ?? "")}{e.athlete_state ? ` · ${e.athlete_state}` : ""}</div></td>
                      <td className="px-3 py-2"><Time ms={e.time_ms as number} basis={String(e.time_basis)} /></td>
                      <td className="px-3 py-2 hidden md:table-cell text-mute">{String(e.age_group ?? e.original_category ?? "—")}</td>
                      <td className="px-3 py-2 hidden md:table-cell text-mute truncate max-w-48">{String(e.team ?? "—")}</td>
                      <td className="px-3 py-2"><Link href={`/provas/${e.event_slug}/${e.year}`} className="hover:underline">{String(e.event_name)}</Link><div className="text-[11px] text-mute">{fmtDate(e.event_date)}</div></td>
                      <td className="px-3 py-2 hidden lg:table-cell"><Badge v={String(e.course_verification_status)} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <section className="grid md:grid-cols-2 gap-4 text-sm">
            <div className="rounded-xl border border-line bg-panel p-4">
              <h2 className="font-medium">Exclusões deste ranking</h2>
              <ul className="mt-2 space-y-1 text-mute">
                {data.exclusions.length === 0 && <li>Nenhuma.</li>}
                {data.exclusions.map((x) => (
                  <li key={x.reason} className="flex justify-between gap-4"><span>{REASONS[x.reason] ?? x.reason}</span><span className="num">{fmtInt(x.n)}</span></li>
                ))}
              </ul>
            </div>
            <div className="rounded-xl border border-line bg-panel p-4">
              <h2 className="font-medium">Metodologia</h2>
              <p className="mt-2 text-mute text-xs leading-relaxed">{String(data.snap.methodology_md)}</p>
              <p className="mt-2 text-xs"><span className="text-warn">pub</span> = tempo publicado pela fonte sem indicar se é bruto ou líquido.</p>
              <Link href="/metodologia" className="text-xs text-volt mt-2 inline-block">Metodologia completa →</Link>
            </div>
          </section>
        </>
      )}
    </div>
  );
}
