"use client";
import { useRef } from "react";
import { gsap, useGSAP } from "@/lib/motion/gsap";
import { MQ } from "@/lib/motion/breakpoints";
import { Tag } from "@/components/ui/Tag";

const STEPS = [
  { n: "01", t: "crie seu pace id.", d: "E-mail com código de verificação, dados básicos e de onde você corre. Leva poucos minutos.", s: "disponível agora" },
  { n: "02", t: "meu primeiro registro.", d: "Número de registro permanente, carteirinha digital com QR de verificação e área pessoal.", s: "disponível agora" },
  { n: "03", t: "sua história. nossa memória.", d: "Arquivo privado para certificados e comprovantes. Reivindicação de resultados oficiais com validação.", s: "arquivo agora · resultados em breve" },
  { n: "04", t: "seu talento. nosso compromisso.", d: "Rankings, calendário e programa de apoio a atletas.", s: "próximas fases" },
];

/** 09 · Como funciona. Desktop: sequência sticky (cada etapa com sua timeline). Mobile: fluxo vertical. */
export function HowItWorks() {
  const root = useRef<HTMLElement>(null);
  useGSAP(() => {
    const q = gsap.utils.selector(root);
    const mm = gsap.matchMedia();
    mm.add(MQ.desktop, () => {
      const steps = q("[data-step]");
      const tl = gsap.timeline({ scrollTrigger: { trigger: q("[data-how-stage]")[0]!, start: "top top", end: `+=${steps.length * 70}%`, pin: true, scrub: 0.5 } });
      steps.forEach((step, i) => {
        tl.addLabel(`s${i}`);
        if (i > 0) tl.to(steps[i - 1]!, { autoAlpha: 0, yPercent: -20, duration: 0.4 }, `s${i}`);
        tl.fromTo(step, { autoAlpha: i === 0 ? 1 : 0, yPercent: i === 0 ? 0 : 20 }, { autoAlpha: 1, yPercent: 0, duration: 0.4 }, `s${i}`)
          .fromTo(q("[data-progress]"), { scaleX: i / steps.length }, { scaleX: (i + 1) / steps.length, duration: 0.4, ease: "none" }, `s${i}`)
          .fromTo((step as HTMLElement).querySelector("[data-num]"), { yPercent: 100 }, { yPercent: 0, duration: 0.4 }, `s${i}`)
          .to({}, { duration: 0.6 });
      });
    });
    return () => mm.revert();
  }, { scope: root });

  return (
    <section ref={root} aria-labelledby="how-title" className="bg-white">
      <div data-how-stage className="relative py-24 lg:flex lg:min-h-[100svh] lg:flex-col lg:justify-center lg:py-0">
        <div className="grid-ed">
          <p className="t-label col-span-full mb-6 flex items-center gap-3"><span className="t-num">08</span><span className="h-px w-10 bg-black" /><span id="how-title">como funciona</span></p>
          <div className="col-span-full hidden h-[3px] bg-black/10 lg:block"><div data-progress className="h-full origin-left bg-acid" /></div>
        </div>
        <ol className="grid-ed mt-10 gap-y-14 lg:relative lg:mt-16 lg:block lg:h-[52vh]">
          {STEPS.map((s) => (
            <li key={s.n} data-step className="col-span-full lg:absolute lg:inset-x-[var(--margin)] lg:top-0 lg:grid lg:grid-cols-12 lg:gap-x-[var(--gutter)]">
              <span className="line-mask lg:col-span-4"><span data-num className="t-num block text-[clamp(5rem,16vw,15rem)] font-black italic leading-[0.8] tracking-[-0.06em]">{s.n}</span></span>
              <div className="mt-4 lg:col-span-7 lg:col-start-6 lg:mt-0">
                <p className="t-h1">{s.t}</p>
                <p className="t-lead mt-4 max-w-lg">{s.d}</p>
                <div className="mt-5"><Tag tone={s.s === "disponível agora" ? "acid" : "line"}>{s.s}</Tag></div>
              </div>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
