"use client";
import { useRef, useState } from "react";
import { Flip, gsap, useGSAP } from "@/lib/motion/gsap";
import { TextReveal } from "@/components/motion/TextReveal";
import { ButtonLink } from "@/components/ui/Button";
import { Tag } from "@/components/ui/Tag";

const DISTANCES = [
  { key: "5", label: "5 km" },
  { key: "10", label: "10 km" },
  { key: "21", label: "21 km" },
  { key: "42", label: "42 km" },
];
const SCOPES = ["Nacional", "Regional", "Estadual", "Municipal", "Por categoria", "Por faixa etária", "Por temporada"];

/** Prévia ILUSTRATIVA (sem nomes ou tempos de pessoas reais). */
const DEMO_ROWS = ["Atleta A", "Atleta B", "Atleta C", "Atleta D", "Atleta E"];

/** 05 · Ranking. Selecionar a distância reorganiza a composição (GSAP Flip). */
export function Ranking() {
  const root = useRef<HTMLElement>(null);
  const [active, setActive] = useState("42");
  const { contextSafe } = useGSAP({ scope: root });

  const select = contextSafe((key: string) => {
    if (key === active) return;
    const state = Flip.getState(root.current!.querySelectorAll("[data-dist]"));
    setActive(key);
    requestAnimationFrame(() => {
      Flip.from(state, { duration: 0.7, ease: "race", absolute: false, nested: true, scale: true });
      gsap.from(root.current!.querySelectorAll("[data-demo-row]"), { autoAlpha: 0, x: -24, stagger: 0.05, duration: 0.4 });
    });
  });

  return (
    <section ref={root} aria-labelledby="ranking-title" data-theme="dark" className="on-dark bg-black py-24 text-white lg:py-36">
      <div className="grid-ed gap-y-10">
        <div className="col-span-full lg:col-span-7">
          <p className="t-label mb-6 flex items-center gap-3 text-white/60"><span className="t-num text-acid">04</span><span className="h-px w-10 bg-white/40" />nosso ranking</p>
          <TextReveal as="h2" className="t-display"><span id="ranking-title">seu tempo tem valor.</span></TextReveal>
        </div>
        <div className="col-span-full flex flex-wrap items-end gap-x-6 gap-y-2" role="tablist" aria-label="Distância">
          {DISTANCES.map((d) => {
            const on = d.key === active;
            return (
              <button key={d.key} role="tab" aria-selected={on} data-dist data-flip-id={d.key} onClick={() => select(d.key)}
                className={`text-left font-black italic leading-[0.8] tracking-[-0.06em] transition-colors ${on ? "order-first text-[clamp(7rem,22vw,22rem)] text-white" : "text-[clamp(3rem,7vw,6.5rem)] text-white/50 hover:text-white/60"}`}>
                {d.key}<span className="text-[0.32em] tracking-normal">km</span>
              </button>
            );
          })}
        </div>
        <div className="col-span-full grid gap-10 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <p className="t-label text-white/50">classificações previstas</p>
            <ul className="mt-4 flex flex-wrap gap-2">{SCOPES.map((s) => <li key={s} className="border border-white/25 px-3 py-1.5 text-sm">{s}</li>)}</ul>
            <div className="mt-10 grid gap-6 text-sm text-white/75 md:grid-cols-2">
              <div><p className="font-bold text-white">ranking histórico</p><p className="mt-2 font-serif text-base">Todas as marcas registradas de cada atleta ao longo do tempo, para acompanhar a evolução.</p></div>
              <div><p className="font-bold text-white">ranking classificatório</p><p className="mt-2 font-serif text-base">Uma temporada, com regras públicas: percurso certificado, tempo oficial e categorias que não se misturam.</p></div>
            </div>
            <p className="mt-8 font-serif text-white/60">Resultados históricos entram aos poucos, de fontes autorizadas. Você poderá reivindicar e validar os seus. Nem tudo estará disponível no lançamento.</p>
          </div>
          <div className="lg:col-span-6 lg:col-start-7">
            <div className="flex items-center justify-between border-b border-white/20 pb-3">
              <p className="font-bold">{DISTANCES.find((d) => d.key === active)!.label} · nacional</p>
              <Tag tone="pink">demonstração ilustrativa</Tag>
            </div>
            <ol aria-label="Exemplo ilustrativo de ranking, sem dados reais">
              {DEMO_ROWS.map((n, i) => (
                <li key={n} data-demo-row className="grid grid-cols-[3rem_1fr_auto] items-center border-b border-white/10 py-4">
                  <span className="t-num text-2xl font-black italic text-acid">{i + 1}</span>
                  <span>{n} <span className="text-white/60">· cidade, UF</span></span>
                  <span className="t-num text-white/60">--:--:--</span>
                </li>
              ))}
            </ol>
            <div className="mt-8"><ButtonLink href="/ranking" variant="white">Conhecer o Nosso Ranking</ButtonLink></div>
          </div>
        </div>
      </div>
    </section>
  );
}
