"use client";
import { useRef } from "react";
import { gsap, useGSAP } from "@/lib/motion/gsap";
import { MQ } from "@/lib/motion/breakpoints";
import { BRAZIL_UFS, BRAZIL_VIEWBOX } from "@/features/territory/brazil-map";
import { RunzStars, Strip } from "@/components/paper/Paper";

/**
 * Mapa-letreiro: o Brasil (malha IBGE) em verde, com as letras recortadas dentro dele.
 * As letras são "furos" (máscara) que revelam o papel por trás. Entram como recortes caindo no lugar.
 */
export function BrazilType() {
  const root = useRef<HTMLElement>(null);
  useGSAP(() => {
    const q = gsap.utils.selector(root);
    const mm = gsap.matchMedia();
    mm.add(MQ.motionOk, () => {
      const tl = gsap.timeline({ scrollTrigger: { trigger: root.current!, start: "top 70%", end: "center 45%", scrub: 0.6 } });
      tl.from(q("[data-map]"), { scale: 0.86, rotate: -4, transformOrigin: "50% 50%", ease: "none" })
        .from(q("[data-letter]"), { y: -220, rotate: (i) => (i % 2 ? 25 : -25), opacity: 0, stagger: 0.06, ease: "back.out(1.5)" }, 0)
        .from(q("[data-caption] > *"), { autoAlpha: 0, x: -30, stagger: 0.1 }, 0.4);
    });
    return () => mm.revert();
  }, { scope: root });

  // Posições calibradas para a silhueta (viewBox 1000×1031): mais largo em cima, afunila embaixo.
  const rows = [
    { t: "bra", x: 470, y: 420, s: 300 },
    { t: "sil", x: 560, y: 690, s: 290 },
  ];
  return (
    <section ref={root} aria-labelledby="brtype-title" className="grain grain-light relative overflow-hidden bg-paper py-20 lg:py-28">
      <div className="grid-ed items-center gap-y-10">
        <div className="col-span-full lg:col-span-7">
          <svg data-map viewBox={BRAZIL_VIEWBOX} className="paper-cut mx-auto h-auto w-full max-w-[760px]" role="img" aria-label="Mapa do Brasil com a palavra brasil recortada dentro">
            <defs>
              <mask id="br-letters" maskUnits="userSpaceOnUse">
                <rect width="1000" height="1031" fill="#fff" />
                {rows.map((r) => (
                  <text key={r.t} data-letter x={r.x} y={r.y} textAnchor="middle" fontSize={r.s} fontWeight={900} fontStyle="italic" letterSpacing={-r.s * 0.04} fontFamily="var(--font-vietnam), sans-serif" fill="#000">
                    {r.t}
                  </text>
                ))}
              </mask>
            </defs>
            <g mask="url(#br-letters)">
              {BRAZIL_UFS.map((u) => <path key={u.uf} d={u.path} fill="#0A9A4A" stroke="#0A9A4A" strokeWidth={3} strokeLinejoin="round" />)}
            </g>
          </svg>
        </div>
        <div data-caption className="col-span-full lg:col-span-4 lg:col-start-9">
          <RunzStars className="w-20" color="#FF025A" />
          <h2 id="brtype-title" className="t-h1 mt-6">milhões de ritmos. um só movimento.</h2>
          <p className="t-lead mt-5 text-black/80">27 estados, 5 regiões. Do Oiapoque ao Chuí, de quem corre a primeira prova a quem disputa o pódio.</p>
          <div className="mt-6"><Strip tone="sun" rotate={-2}>a corrida é nossa.</Strip></div>
        </div>
      </div>
    </section>
  );
}
