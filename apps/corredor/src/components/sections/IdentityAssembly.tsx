"use client";
import { useRef, useState } from "react";
import { Flip, gsap, useGSAP } from "@/lib/motion/gsap";
import { MQ } from "@/lib/motion/breakpoints";
import { ButtonLink } from "@/components/ui/Button";
import { TextReveal } from "@/components/motion/TextReveal";
import { IdentityCard, type CardData } from "@/features/identity/IdentityCard";

const DEMO: CardData = {
  name: "seu nome esportivo",
  place: "sua cidade · UF",
  registrationNumber: "26-000000-0",
  issuedAt: null,
  entryYear: 2027,
  founderNumber: null,
  status: "ILUSTRATIVA",
  photoUrl: null,
  qrSvg: null,
};

const PIECES = [
  { key: "photo", label: "fotografia", content: <span className="block aspect-square w-24 bg-graphite lg:w-32" />, x: "4%", y: "8%", r: -8 },
  { key: "name", label: "nome", content: <span className="text-3xl font-black italic lg:text-5xl">seu nome.</span>, x: "58%", y: "4%", r: 4 },
  { key: "city", label: "cidade", content: <span className="font-serif text-xl lg:text-2xl">sua cidade · UF</span>, x: "66%", y: "40%", r: -3 },
  { key: "number", label: "registro individual", content: <span className="t-num text-3xl font-black text-acid lg:text-5xl">26-000000-0</span>, x: "6%", y: "62%", r: 2 },
  { key: "distance", label: "distância", content: <span className="text-5xl font-black italic lg:text-7xl">42k</span>, x: "40%", y: "70%", r: -6 },
  { key: "year", label: "ano de entrada", content: <span className="t-num text-4xl font-black lg:text-6xl">2027</span>, x: "78%", y: "72%", r: 7 },
  { key: "qr", label: "QR code ilustrativo", content: <span className="grid size-20 grid-cols-5 gap-1 bg-black p-2 lg:size-24">{Array.from({ length: 25 }, (_, i) => <span key={i} className={(i * 7 + 3) % 4 ? "bg-white" : ""} />)}</span>, x: "30%", y: "30%", r: 10 },
] as const;

/**
 * 03 · Identity Assembly. As peças começam espalhadas e, com a rolagem, viajam até a carteirinha.
 * Técnica: Flip.fit calcula a transformação de cada peça até sua posição na carteirinha; o tween é ligado
 * ao scroll (scrub). Desktop: pin moderado + rotação sutil com o mouse. Mobile: montagem simples + frente/verso.
 */
export function IdentityAssembly() {
  const root = useRef<HTMLElement>(null);
  const [side, setSide] = useState<"front" | "back">("front");

  useGSAP((_, contextSafe) => {
    const q = gsap.utils.selector(root);
    const mm = gsap.matchMedia();
    mm.add({ desktop: MQ.desktop, small: `(max-width: 1099px) and ${MQ.motionOk}` }, (c) => {
      const desktop = (c.conditions as { desktop: boolean }).desktop;
      const tl = gsap.timeline({
        scrollTrigger: desktop
          ? { trigger: q("[data-assembly-stage]")[0]!, start: "top top", end: "+=160%", pin: true, scrub: 0.7 }
          : { trigger: q("[data-assembly-stage]")[0]!, start: "top 70%", end: "bottom 60%", scrub: 0.7 },
      });
      tl.from(q("[data-card-shell]"), { autoAlpha: 0, scale: 0.9, duration: 0.3 }, 0);
      q("[data-piece]").forEach((piece, i) => {
        const key = (piece as HTMLElement).dataset.piece!;
        const target = q(`[data-card-shell] [data-part='${key}']`)[0];
        if (!target) { tl.to(piece, { autoAlpha: 0, y: -30, duration: 0.25 }, 0.25); return; }
        const vars = Flip.fit(piece, target, { scale: true, getVars: true }) as gsap.TweenVars;
        tl.to(piece, { ...vars, rotation: 0, duration: 0.6, ease: "power2.inOut" }, 0.1 + i * 0.06)
          .to(piece, { autoAlpha: 0, duration: 0.15 }, ">-0.05");
      });
      tl.from(q("[data-card-shell] [data-part]"), { autoAlpha: 0, duration: 0.2, stagger: 0.03 }, 0.55)
        .fromTo(q("[data-card-shell] [data-part='raceline']"), { drawSVG: "0%" }, { drawSVG: "100%", duration: 0.4 }, 0.8)
        .from(q("[data-assembly-cta]"), { autoAlpha: 0, y: 20, duration: 0.2 }, 0.95);

      if (desktop && window.matchMedia(MQ.fineHover).matches) {
        const card = q("[data-tilt]")[0] as HTMLElement;
        const rx = gsap.quickTo(card, "rotationX", { duration: 0.6, ease: "power3.out" });
        const ry = gsap.quickTo(card, "rotationY", { duration: 0.6, ease: "power3.out" });
        const move = contextSafe!((e: PointerEvent) => {
          const r = card.getBoundingClientRect();
          ry(((e.clientX - r.left) / r.width - 0.5) * 14);
          rx(-((e.clientY - r.top) / r.height - 0.5) * 10);
        });
        const leave = contextSafe!(() => { rx(0); ry(0); });
        card.addEventListener("pointermove", move);
        card.addEventListener("pointerleave", leave);
        return () => { card.removeEventListener("pointermove", move); card.removeEventListener("pointerleave", leave); };
      }
    });
    mm.add(MQ.reduce, () => gsap.set(q("[data-piece]"), { autoAlpha: 0 }));
    return () => mm.revert();
  }, { scope: root });

  return (
    <section ref={root} aria-labelledby="identity-title" data-theme="dark" className="on-dark relative bg-graphite text-white">
      <div data-assembly-stage className="relative min-h-[100svh] overflow-hidden pb-16 pt-[calc(var(--header-h)+32px)]">
        <div className="grid-ed relative z-10">
          <p className="t-label col-span-full mb-6 flex items-center gap-3 text-white/60"><span className="t-num text-acid">02</span><span className="h-px w-10 bg-white/40" />meu pace id</p>
          <TextReveal as="h2" className="t-display col-span-full lg:col-span-6"><span id="identity-title">meu primeiro registro.</span></TextReveal>
          <p className="t-lead col-span-full mt-6 text-white/75 lg:col-span-4">Seu Pace ID: uma identidade para cada corredor. Individual, permanente e independente de organizadoras ou plataformas de inscrição.</p>
        </div>

        {/* Peças soltas */}
        <div className="pointer-events-none absolute inset-x-[var(--margin)] bottom-[8%] top-[34%] hidden md:block" aria-hidden>
          {PIECES.map((p) => (
            <div key={p.key} data-piece={p.key} className="absolute origin-top-left" style={{ left: p.x, top: p.y, transform: `rotate(${p.r}deg)` }}>
              <span className="t-label mb-2 block text-white/50">{p.label}</span>
              {p.content}
            </div>
          ))}
        </div>

        {/* Carteirinha final */}
        <div className="grid-ed relative z-10 mt-12 lg:mt-0">
          <div className="col-span-full lg:col-span-6 lg:col-start-7 lg:-mt-[12vh]" style={{ perspective: 1200 }}>
            <div data-tilt className="will-change-transform [transform-style:preserve-3d]">
              <div data-card-shell>
                <IdentityCard data={DEMO} side={side} illustrative />
              </div>
            </div>
            <div data-assembly-cta className="mt-6 flex flex-wrap items-center gap-3">
              <ButtonLink href="/cadastro" variant="white">Crie seu Pace ID</ButtonLink>
              <button type="button" onClick={() => setSide((s) => (s === "front" ? "back" : "front"))} className="h-14 border border-white/40 px-5 text-sm font-bold" aria-pressed={side === "back"}>
                ver {side === "front" ? "verso" : "frente"}
              </button>
              <p className="t-label w-full text-white/50">Credencial esportiva privada. Não substitui RG, CPF ou qualquer documento civil.</p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
