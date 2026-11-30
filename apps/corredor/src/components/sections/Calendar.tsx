"use client";
import { useRef } from "react";
import { gsap, useGSAP } from "@/lib/motion/gsap";
import { MQ } from "@/lib/motion/breakpoints";
import { TextReveal } from "@/components/motion/TextReveal";
import { ButtonLink } from "@/components/ui/Button";
import { Soon } from "@/components/ui/Tag";
import { REGIONS } from "@/features/territory/brazil-map";

const FILTERS = ["Estado", "Cidade", "Distância", "Período", "Credenciamento"];

/**
 * 06 · Calendário. Ainda sem base de eventos publicada: apresenta a funcionalidade, sem inventar datas.
 * Desktop: faixa horizontal ligada à rolagem (pin do wrapper + containerAnimation). Mobile: rolagem nativa.
 */
export function Calendar() {
  const root = useRef<HTMLElement>(null);
  useGSAP(() => {
    const mm = gsap.matchMedia();
    mm.add(MQ.desktop, () => {
      const track = root.current!.querySelector<HTMLElement>("[data-track]")!;
      const dist = () => track.scrollWidth - window.innerWidth + 64;
      gsap.to(track, { x: () => -dist(), ease: "none", scrollTrigger: { trigger: root.current!.querySelector("[data-pinwrap]")!, start: "top top", end: () => `+=${dist()}`, pin: true, scrub: 0.6, invalidateOnRefresh: true } });
    });
    return () => mm.revert();
  }, { scope: root });

  return (
    <section ref={root} aria-labelledby="calendar-title" className="bg-offwhite">
      <div data-pinwrap className="flex min-h-[100svh] flex-col justify-center overflow-hidden py-24">
        <div className="grid-ed">
          <p className="t-label col-span-full mb-6 flex items-center gap-3"><span className="t-num">05</span><span className="h-px w-10 bg-black" />um país em movimento</p>
          <TextReveal as="h2" className="t-display col-span-full lg:col-span-8"><span id="calendar-title">nosso circuito.</span></TextReveal>
          <div className="col-span-full mt-6 flex flex-wrap items-center gap-2">
            {FILTERS.map((f) => <span key={f} className="border border-black/30 px-3 py-1.5 text-sm text-black/75">{f}</span>)}
            <Soon label="filtros na abertura do calendário" />
          </div>
        </div>
        <div className="no-scrollbar mt-12 overflow-x-auto lg:overflow-visible">
          <ul data-track className="flex w-max gap-4 px-[var(--margin)]">
            {REGIONS.map((r, i) => (
              <li key={r} className="flex h-[52vh] min-h-[340px] w-[78vw] flex-col justify-between bg-white p-6 md:w-[44vw] lg:w-[30vw]">
                <div className="flex items-start justify-between"><span className="t-label t-num">{String(i + 1).padStart(2, "0")} / 05</span><Soon /></div>
                <div>
                  <p className="t-h1">{r.toLowerCase()}.</p>
                  <p className="mt-4 font-serif text-lg text-black/70">Provas da região com data, cidade e distâncias, diferenciando eventos apenas listados dos credenciados pelo programa.</p>
                </div>
                <p className="text-xs text-black/75">Nenhuma data é exibida antes de ser confirmada pela organização.</p>
              </li>
            ))}
            <li className="flex h-[52vh] min-h-[340px] w-[78vw] flex-col justify-end bg-black p-6 text-white md:w-[44vw] lg:w-[30vw]">
              <p className="t-h2">organiza provas?</p>
              <p className="mt-3 font-serif text-white/70">Queremos o seu evento no calendário nacional.</p>
              <div className="mt-6"><ButtonLink href="/eventos" variant="white">Explorar eventos</ButtonLink></div>
            </li>
          </ul>
        </div>
      </div>
    </section>
  );
}
