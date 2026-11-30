"use client";
import { useMemo, useState } from "react";
import type { Guide, GuideCategory } from "./data";

const CATS: { key: GuideCategory; label: string; short: string }[] = [
  { key: "MARATHON", label: "Maratonas", short: "42 km" },
  { key: "HALF_MARATHON", label: "Meias-maratonas", short: "21 km" },
  { key: "10K", label: "10 km", short: "10 km" },
  { key: "5K", label: "5 km", short: "5 km" },
];

function Rp({ n }: { n: number | null }) {
  if (n === null) return <span className="text-black/60">—</span>;
  return (
    <span className="inline-flex items-center gap-1" role="img" aria-label={`Boa para bater recorde: ${n} de 5`}>
      {[1, 2, 3, 4, 5].map((i) => <span key={i} aria-hidden className={`h-3 w-3 ${i <= n ? "bg-black" : "border border-black/35"}`} />)}
    </span>
  );
}

/** Guia editorial 2026: abas por distância, filtro por UF. Sóbrio (preto e papel), verde só na seleção. */
export function GuideBoard({ guide }: { guide: Guide }) {
  const [cat, setCat] = useState<GuideCategory>("MARATHON");
  const [uf, setUf] = useState("");
  const ufs = useMemo(() => [...new Set(guide.entries.map((e) => e.state).filter(Boolean) as string[])].sort(), [guide]);
  const list = guide.entries.filter((e) => e.category === cat && (!uf || e.state === uf));
  const current = CATS.find((c) => c.key === cat)!;

  return (
    <section aria-labelledby="guide-title" className="bg-paper py-20 lg:py-28">
      <div className="grid-ed gap-y-8">
        <div className="col-span-full lg:col-span-7">
          <p className="t-label mb-6 flex items-center gap-3"><span className="t-num">{guide.year}</span><span className="h-px w-10 bg-black" />guia de corridas</p>
          <h2 id="guide-title" className="t-h1">as melhores corridas de rua do brasil.</h2>
          <p className="t-lead mt-6 max-w-2xl">As 20 melhores corridas de cada distância para fazer seu melhor tempo: lugares planos, clima bom e boa organização.</p>
          <details className="mt-4 max-w-2xl text-sm"><summary className="cursor-pointer font-bold underline">como escolhemos</summary><p className="mt-2 text-black/80">{guide.criteria}</p></details>
        </div>
        <aside className="col-span-full self-end border-l-2 border-black pl-4 text-sm lg:col-span-4 lg:col-start-9">
          <p className="font-mono text-xs uppercase">bom saber</p>
          <p className="mt-2">{guide.calendarNote}</p>
        </aside>

        <div className="col-span-full flex flex-wrap items-end justify-between gap-4 border-b-2 border-black pb-3">
          <div role="tablist" aria-label="Distância" className="flex flex-wrap gap-2">
            {CATS.map((c) => (
              <button key={c.key} type="button" role="tab" aria-selected={cat === c.key} onClick={() => setCat(c.key)}
                className={`min-h-11 px-4 text-sm font-bold ${cat === c.key ? "bg-black text-white" : "border border-black"}`}>
                {c.label}
              </button>
            ))}
          </div>
          <label className="flex items-center gap-2 text-sm">
            <span className="font-mono text-xs uppercase">estado</span>
            <select value={uf} onChange={(e) => setUf(e.target.value)} className="min-h-11 border border-black bg-white px-3">
              <option value="">todos</option>
              {ufs.map((u) => <option key={u} value={u}>{u}</option>)}
            </select>
          </label>
        </div>

        <div role="tabpanel" aria-label={`As 20 melhores: ${current.label}`} className="col-span-full">
          <p className="mb-4 font-mono text-xs uppercase text-black/75">as 20 melhores · {current.label.toLowerCase()} · {current.short}{uf ? ` · ${uf}` : ""} · {list.length} {list.length === 1 ? "prova" : "provas"}</p>
          {list.length === 0 ? (
            <p className="py-10 text-lg">Nenhuma prova deste estado nesta distância.</p>
          ) : (
            <ol className="divide-y divide-black/15 border-y border-black/15">
              {list.map((e) => (
                <li key={`${e.category}-${e.position}`} className="grid grid-cols-[3.2rem_1fr] gap-x-4 gap-y-2 py-5 md:grid-cols-[4.5rem_1.4fr_1fr_8rem] md:items-center">
                  <span className={`t-num text-3xl font-black italic leading-none md:text-4xl ${e.position <= 3 ? "text-black" : "text-black/45"}`}>
                    {e.position}<span className="text-lg">º</span>
                  </span>
                  <div className="min-w-0">
                    <p className="text-lg font-black leading-tight">{e.label}</p>
                    <p className="mt-1 font-mono text-xs uppercase text-black/75">{e.city}{e.state ? ` · ${e.state}` : ""} · data a confirmar</p>
                  </div>
                  <p className="col-start-2 text-sm leading-snug text-black/80 md:col-start-auto">{e.highlight ?? "—"}</p>
                  <div className="col-start-2 flex items-center gap-2 md:col-start-auto md:justify-end">
                    <span className="font-mono text-[11px] uppercase md:hidden">boa p/ recorde</span><Rp n={e.rp} />
                  </div>
                </li>
              ))}
            </ol>
          )}
        </div>

        <p className="col-span-full text-xs text-black/75">{guide.sourceNote} Quadradinhos pretos: quanto a corrida ajuda a fazer seu melhor tempo (1 a 5). Plana, clima bom e bem medida = mais quadradinhos.</p>
      </div>
    </section>
  );
}
