"use client";
import { useRef } from "react";
import { useRouter } from "next/navigation";
import { gsap, useGSAP } from "@/lib/motion/gsap";
import { MQ } from "@/lib/motion/breakpoints";
import { TextReveal } from "@/components/motion/TextReveal";
import { RaceLine } from "@/components/motion/RaceLine";

/** 11 · Chegada. A Race Line termina aqui; o CTA "abre" a tela (cortina) na transição para o onboarding. */
export function FinalCta() {
  const root = useRef<HTMLElement>(null);
  const router = useRouter();
  const { contextSafe } = useGSAP({ scope: root });
  const go = contextSafe((e: React.MouseEvent) => {
    if (window.matchMedia(MQ.reduce).matches) return;
    e.preventDefault();
    const curtain = root.current!.querySelector<HTMLElement>("[data-curtain]")!;
    gsap.timeline({ onComplete: () => router.push("/cadastro") })
      .set(curtain, { display: "block" })
      .fromTo(curtain, { clipPath: "circle(0% at 50% 70%)" }, { clipPath: "circle(150% at 50% 70%)", duration: 0.8, ease: "race" });
  });
  return (
    <section ref={root} aria-labelledby="final-title" data-theme="dark" className="on-dark relative overflow-hidden bg-black pb-24 pt-10 text-white lg:pb-36">
      <RaceLine variant="finish" className="h-[160px]" start="top 90%" end="center 50%" />
      <div className="grid-ed mt-10 gap-y-8">
        <TextReveal as="h2" className="t-mega col-span-full"><span id="final-title">o pace é seu. o movimento é nosso.</span></TextReveal>
        <p className="t-lead col-span-full text-white/75 lg:col-span-6">Seu próximo passo. Nosso futuro. Não importa se você está começando agora ou se já percorreu milhares de quilômetros: existe um lugar para você no futuro da corrida brasileira. #OMovimentoÉNosso</p>
        <div className="col-span-full lg:col-span-5 lg:col-start-8 lg:self-end lg:justify-self-end">
          <a href="/cadastro" onClick={go} className="group flex h-20 items-center justify-between gap-8 bg-white px-8 text-lg font-black text-black">
            Crie sua identidade.
            <span aria-hidden className="block h-[3px] w-12 origin-left bg-acid transition-transform duration-300 group-hover:scale-x-150" />
          </a>
        </div>
      </div>
      <div data-curtain aria-hidden className="fixed inset-0 z-[70] hidden bg-acid" />
    </section>
  );
}
