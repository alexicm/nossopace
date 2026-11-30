"use client";
import Image from "next/image";
import { useRef } from "react";
import { gsap, ScrollTrigger, useGSAP } from "@/lib/motion/gsap";
import { MQ } from "@/lib/motion/breakpoints";
import { ButtonLink } from "@/components/ui/Button";
import { Magnetic } from "@/components/motion/MagneticButton";
import { RunzStars, Strip } from "@/components/paper/Paper";
import { Postmark } from "@/features/identity/Postmark";

// Mote da campanha: "o pace é seu. o movimento é nosso." (quatro recortes de papel)
const WORDS = [
  { w: "o pace", r: -2, tone: "bg-paper" },
  { w: "é seu.", r: 1.5, tone: "bg-paper" },
  { w: "o movimento", r: -1, tone: "bg-paper" },
  { w: "é nosso.", r: 2, tone: "bg-acid" },
];
const TICKS = ["0", "5", "10", "21,0975", "42,195"];

/**
 * HERO · campanha "nossopace." (powered by RUNZ) em cartaz de papel recortado.
 * Abertura (não bloqueante): linha de largada → ilustração revelada por máscara → palavras de papel
 * "coladas" uma a uma → faixas de fita + CTA → Race Line tracejada.
 * Scroll (desktop, pin moderado): movimento (parallax) → palavras se soltam → "todo corredor tem uma
 * história." → carimbo postal bate na carteirinha (ponte para a Identity Assembly).
 * Mobile: narrativa vertical sem pin. Reduced motion: composição final estática.
 */
export function Hero() {
  const root = useRef<HTMLElement>(null);

  useGSAP(
    (_, contextSafe) => {
      const q = gsap.utils.selector(root);
      const mm = gsap.matchMedia();
      mm.add({ desktop: MQ.desktop, small: `(max-width: 1099px) and ${MQ.motionOk}` }, (ctx) => {
        const { desktop } = ctx.conditions as { desktop: boolean };
        const intro = gsap.timeline({ defaults: { ease: "race" } });
        intro
          .fromTo(q("[data-startline]"), { scaleX: 0 }, { scaleX: 1, duration: 0.8, transformOrigin: "left center" })
          .fromTo(q("[data-art]"), { clipPath: "inset(0% 0% 100% 0%)" }, { clipPath: "inset(0% 0% 0% 0%)", duration: 1.1 }, "<0.1")
          .from(q("[data-art] img"), { scale: 1.18, duration: 1.6 }, "<")
          .addLabel("words", "-=0.6")
          .from(q("[data-word-in]"), { y: -120, rotate: (i) => (i % 2 ? 18 : -14), autoAlpha: 0, stagger: 0.09, duration: 0.7, ease: "back.out(1.6)" }, "words")
          .from(q("[data-intro-copy]"), { autoAlpha: 0, y: 20, stagger: 0.08, duration: 0.6 }, "words+=0.6")
          .fromTo(q("[data-hero-race]"), { drawSVG: "0%" }, { drawSVG: "100%", duration: 1.6, ease: "power2.inOut" }, "words+=0.5");

        if (window.matchMedia(MQ.fineHover).matches) {
          const layers = q("[data-depth]").map((el) => ({
            x: gsap.quickTo(el, "x", { duration: 0.9, ease: "power3.out" }),
            y: gsap.quickTo(el, "y", { duration: 0.9, ease: "power3.out" }),
            d: Number((el as HTMLElement).dataset.depth),
          }));
          const move = contextSafe!((e: PointerEvent) => {
            const nx = e.clientX / window.innerWidth - 0.5;
            const ny = e.clientY / window.innerHeight - 0.5;
            layers.forEach((l) => { l.x(nx * l.d * 24); l.y(ny * l.d * 16); });
          });
          root.current!.addEventListener("pointermove", move);
          ctx.add(() => () => root.current?.removeEventListener("pointermove", move));
        }

        if (!desktop) {
          gsap.to(q("[data-art] img"), { yPercent: 10, ease: "none", scrollTrigger: { trigger: root.current!, start: "top top", end: "bottom top", scrub: true } });
          return;
        }

        const tl = gsap.timeline({ defaults: { ease: "none" }, scrollTrigger: { trigger: q("[data-stage]")[0]!, start: "top top", end: "+=220%", pin: true, scrub: 0.8, anticipatePin: 1 } });
        tl.addLabel("solta")
          .to(q("[data-art] img"), { scale: 1.12, xPercent: -4, duration: 1.6 }, "solta")
          .to(q("[data-word]"), { y: (i) => -260 - i * 60, x: (i) => (i % 2 ? 140 : -90), rotate: (i) => (i % 2 ? 24 : -30), autoAlpha: 0, stagger: 0.06, duration: 0.8 }, "solta")
          .to(q("[data-intro-copy]"), { autoAlpha: 0, y: -30, duration: 0.4 }, "solta")
          .fromTo(q("[data-art]"), { filter: "saturate(1) brightness(1)" }, { filter: "saturate(0.45) brightness(0.5)", duration: 0.8, immediateRender: false }, "solta")
          .addLabel("resto")
          .fromTo(q("[data-rest]"), { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.01 }, "resto")
          .fromTo(q("[data-rest] [data-strip]"), { clipPath: "inset(0% 100% 0% 0%)" }, { clipPath: "inset(0% 0% 0% 0%)", stagger: 0.12, duration: 0.45 }, "resto")
          .from(q("[data-rest-copy]"), { autoAlpha: 0, y: 30, duration: 0.4 }, "resto+=0.35")
          .to({}, { duration: 0.4 })
          .to(q("[data-rest]"), { autoAlpha: 0, y: -80, duration: 0.5 })
          .addLabel("proposito")
          .fromTo(q("[data-purpose]"), { autoAlpha: 0, scale: 0.85, rotate: -6 }, { autoAlpha: 1, scale: 1, rotate: -2, duration: 0.6, ease: "back.out(1.4)" }, "proposito")
          .addLabel("identidade", "+=0.35")
          .to(q("[data-purpose]"), { y: -140, autoAlpha: 0, duration: 0.5 }, "identidade")
          .fromTo(q("[data-proto-card]"), { autoAlpha: 0, y: 120, rotate: 6 }, { autoAlpha: 1, y: 0, rotate: -3, duration: 0.6, ease: "power2.out" }, "identidade+=0.1")
          .fromTo(q("[data-proto-stamp]"), { autoAlpha: 0, scale: 2.2, rotate: -30 }, { autoAlpha: 1, scale: 1, rotate: -10, duration: 0.3, ease: "power4.in" }, "identidade+=0.6")
          .to(q("[data-proto-card]"), { x: 6, duration: 0.05, yoyo: true, repeat: 3 }, ">")
          .to({}, { duration: 0.3 });
      });
      mm.add(MQ.reduce, () => gsap.set(q("[data-hero-race]"), { drawSVG: "100%" }));
      ScrollTrigger.refresh();
      return () => mm.revert();
    },
    { scope: root },
  );

  return (
    <section ref={root} aria-labelledby="hero-title" data-theme="dark" className="relative bg-cobalt text-white">
      <div data-stage className="grain relative min-h-[100svh] overflow-hidden">
        {/* Ilustração (cartaz). Original, gerada para o projeto; ver matriz de assets. */}
        <div data-art className="absolute inset-0">
          <div data-depth="-0.6" className="absolute -inset-6">
            <Image src="/images/editorial/hero-copacabana.jpg" alt="Ilustração em papel recortado: corredora brasileira em plena passada no calçadão de Copacabana, com o Pão de Açúcar ao fundo." fill priority sizes="100vw" className="object-cover object-[22%_60%] saturate-[0.72] lg:object-[35%_60%]" />
          </div>
          <div className="absolute inset-x-0 top-0 h-48 bg-gradient-to-b from-black/50 to-transparent" />
          <div className="absolute inset-0 bg-gradient-to-b from-cobalt/35 via-transparent to-cobalt/70 lg:bg-gradient-to-r lg:from-transparent lg:via-transparent lg:to-cobalt/25" />
        </div>

        {/* Linha de largada */}
        <div aria-hidden className="absolute inset-x-[var(--margin)] top-[calc(var(--header-h)+8px)] z-10">
          <div data-startline className="h-[3px] w-full bg-white" />
          <div className="mt-1.5 flex justify-between font-mono text-[11px] text-white">{TICKS.map((t) => <span key={t}>{t}</span>)}</div>
        </div>

        {/* Race Line tracejada (linha de pista) */}
        <svg aria-hidden className="pointer-events-none absolute inset-0 z-10 h-full w-full" viewBox="0 0 1000 1000" preserveAspectRatio="none">
          <path data-hero-race d="M -20 960 C 200 900 320 1000 520 950 S 820 860 1020 900" stroke="#fff" strokeWidth="4" strokeDasharray="18 12" fill="none" vectorEffect="non-scaling-stroke" />
        </svg>

        {/* Primeira dobra: só o mote + um CTA. O resto aparece com a rolagem. */}
        <div className="grid-ed relative z-20 min-h-[100svh] content-end pb-[14svh] pt-[calc(var(--header-h)+64px)] lg:content-center lg:pb-0">
          <div className="col-span-full lg:col-span-8 lg:col-start-5">
            <h1 id="hero-title" aria-label="o pace é seu. o movimento é nosso." className="flex flex-wrap items-end gap-x-[0.12em] gap-y-[0.06em] text-[clamp(3.4rem,10vw,8rem)] font-black italic lowercase leading-[0.84] tracking-[-0.055em] text-black" data-depth="0.6">
              {WORDS.map((w) => (
                <span key={w.w} data-word aria-hidden className="inline-block">
                  <span data-word-in className={`paper-cut inline-block px-[0.12em] pb-[0.08em] pt-[0.02em] shadow-[4px_6px_0_rgba(0,0,0,.25)] ${w.tone}`} style={{ transform: `rotate(${w.r}deg)` }}>
                    {w.w}
                  </span>
                </span>
              ))}
            </h1>
            <p data-intro-copy className="mt-8 inline-block bg-black px-3 py-2 text-[clamp(1.05rem,1.6vw,1.35rem)] font-bold leading-snug text-white">
              Coloque suas melhores marcas no ranking do Brasil. <span className="text-acid">Grátis.</span>
            </p>
            <div data-intro-copy className="mt-5">
              <Magnetic><ButtonLink href="/cadastro" variant="white" data-cta="hero-primary">Colocar minhas marcas</ButtonLink></Magnetic>
            </div>
          </div>
        </div>

        {/* Estado 03 · o resto da mensagem (desktop, entra com a rolagem) */}
        <div data-rest aria-hidden className="pointer-events-none invisible absolute inset-0 z-30 hidden items-center lg:flex">
          <div className="grid-ed w-full">
            <div className="col-span-7 col-start-6">
              <RestMessage />
            </div>
          </div>
        </div>

        {/* Estado 04 · propósito (desktop) */}
        <div data-purpose aria-hidden className="pointer-events-none invisible absolute inset-x-0 top-1/2 z-30 hidden -translate-y-1/2 justify-center lg:flex">
          <span className="paper-cut bg-paper px-8 py-4 text-[clamp(3rem,6vw,6.5rem)] font-black italic lowercase leading-[0.9] tracking-[-0.04em] text-black shadow-[8px_10px_0_rgba(0,0,0,.3)]">
            cada passo<br />conta.
          </span>
        </div>

        {/* Estado 05 · carteirinha recebe o carimbo (desktop) */}
        <div data-proto-card aria-hidden className="pointer-events-none invisible absolute left-1/2 top-1/2 z-30 hidden w-[min(600px,46vw)] -translate-x-1/2 -translate-y-1/2 lg:block">
          <div className="relative aspect-[1.586/1] bg-black p-7 text-white shadow-[0_40px_80px_-30px_rgba(0,0,0,.7)]">
            <div className="absolute left-7 top-7 h-[44%] w-[27%] bg-graphite" />
            <p className="absolute left-[37%] top-7 text-4xl font-black italic">seu nome.</p>
            <p className="absolute left-[37%] top-[30%] font-serif text-white/80">sua cidade · UF</p>
            <p className="t-num absolute bottom-10 left-[37%] text-4xl font-black text-acid">26-000000-0</p>
            <p className="absolute bottom-3 left-7 font-mono text-[10px] text-white/70">exemplo</p>
            <div data-proto-stamp className="absolute left-[12%] top-[38%] w-[52%]"><Postmark year={2027} /></div>
          </div>
        </div>
      </div>

      {/* Texto completo para leitores de tela (no desktop ele aparece só na rolagem) */}
      <p className="sr-only">Nosso Pace é o ranking da corrida de rua do Brasil. É grátis. Coloque suas melhores marcas e veja seu lugar na sua cidade, no seu estado e no Brasil. Lançamento nacional em janeiro de 2027.</p>

      {/* Mobile/tablet: o resto da mensagem como bloco próprio */}
      <div className="lg:hidden">
        <div className="grain grid-ed bg-black py-16 text-white">
          <div className="col-span-full"><RestMessage /></div>
        </div>
      </div>
    </section>
  );
}

function RestMessage() {
  return (
    <div aria-hidden>
      <div className="flex flex-col items-start gap-2">
        <span data-strip><Strip rotate={-2} tone="white" className="text-[clamp(1.3rem,2.2vw,2rem)]">suas melhores marcas.</Strip></span>
        <span data-strip className="pl-6"><Strip rotate={1.5} tone="white" className="text-[clamp(1.3rem,2.2vw,2rem)]">seu lugar no ranking.</Strip></span>
        <span data-strip className="pl-2"><Strip rotate={-1} tone="white" className="text-[clamp(1.3rem,2.2vw,2rem)]">na sua cidade e no brasil.</Strip></span>
      </div>
      <div data-rest-copy className="mt-8 max-w-lg">
        <p className="font-serif text-xl leading-snug text-white">Grátis. Procure seu nome nos resultados ou cadastre a prova e o seu tempo. A gente confere e você vê onde está na sua cidade, no seu estado e no Brasil.</p>
        <p className="mt-4 font-mono text-xs uppercase tracking-wider text-white/80">nosso pace · lançamento nacional em janeiro de 2027</p>
      </div>
    </div>
  );
}

export { RunzStars as Stars };
