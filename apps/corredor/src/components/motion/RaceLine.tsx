"use client";
import { useRef } from "react";
import { gsap, useGSAP } from "@/lib/motion/gsap";
import { MQ } from "@/lib/motion/breakpoints";

/**
 * RACE LINE — assinatura visual. Cada seção recebe um trecho com forma própria
 * (largada, percurso urbano, conexões, dados, chegada), desenhado pela rolagem (DrawSVG + scrub).
 * Um marcador percorre o trecho (MotionPath). Decorativo: aria-hidden.
 */
export const RACE_PATHS = {
  start: "M 0 50 L 1000 50",
  urban: "M -20 120 C 120 120 160 40 300 60 S 420 210 560 170 S 700 30 820 80 S 960 200 1020 150",
  network: "M -20 300 C 200 280 260 80 420 120 S 640 340 760 220 S 900 40 1020 90",
  data: "M -20 60 L 220 60 L 260 140 L 520 140 L 560 40 L 800 40 L 840 120 L 1020 120",
  finish: "M -20 160 C 180 160 260 40 420 70 S 640 200 780 120 S 900 60 1020 60",
} as const;

export function RaceLine({ variant, className = "", color = "#B8F705", runner = true, start = "top 80%", end = "bottom 30%", height = 220 }: { variant: keyof typeof RACE_PATHS; className?: string; color?: string; runner?: boolean; start?: string; end?: string; height?: number }) {
  const ref = useRef<SVGSVGElement>(null);
  useGSAP(() => {
    const path = ref.current!.querySelector<SVGPathElement>("[data-line]")!;
    const dot = ref.current!.querySelector<SVGCircleElement>("[data-dot]");
    const mm = gsap.matchMedia();
    mm.add(MQ.motionOk, () => {
      const tl = gsap.timeline({ scrollTrigger: { trigger: ref.current!, start, end, scrub: 0.6 } });
      tl.fromTo(path, { drawSVG: "0%" }, { drawSVG: "100%", ease: "none" });
      if (dot) tl.to(dot, { motionPath: { path, align: path, alignOrigin: [0.5, 0.5] }, ease: "none" }, 0).fromTo(dot, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.05 }, 0);
    });
    mm.add(MQ.reduce, () => { if (dot) gsap.set(dot, { autoAlpha: 0 }); });
    return () => mm.revert();
  }, { scope: ref });
  return (
    <svg ref={ref} aria-hidden className={`pointer-events-none block w-full overflow-visible ${className}`} viewBox={`0 0 1000 ${height}`} preserveAspectRatio="none">
      <path data-line d={RACE_PATHS[variant]} stroke={color} strokeWidth={3} fill="none" vectorEffect="non-scaling-stroke" strokeLinecap="square" />
      {runner && <circle data-dot r={7} fill={color} cx={0} cy={0} />}
    </svg>
  );
}
