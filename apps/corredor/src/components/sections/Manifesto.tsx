"use client";
import { useRef } from "react";
import { gsap, SplitText, useGSAP } from "@/lib/motion/gsap";
import { MQ } from "@/lib/motion/breakpoints";
import { RaceLine } from "@/components/motion/RaceLine";
import { TextReveal } from "@/components/motion/TextReveal";
import Image from "next/image";
import { Strip } from "@/components/paper/Paper";

/** 02 · Manifesto. Leitura guiada: as palavras "acendem" conforme a rolagem; destaques ganham sublinhado ácido. */
export function Manifesto() {
  const root = useRef<HTMLElement>(null);
  useGSAP(() => {
    const mm = gsap.matchMedia();
    mm.add(MQ.motionOk, () => {
      root.current!.querySelectorAll<HTMLElement>("[data-read]").forEach((p) => {
        SplitText.create(p, {
          type: "words",
          autoSplit: true,
          onSplit: (s) => gsap.fromTo(s.words, { opacity: 0.16 }, { opacity: 1, stagger: 0.05, ease: "none", scrollTrigger: { trigger: p, start: "top 80%", end: "bottom 45%", scrub: true } }),
        });
      });
      gsap.from(root.current!.querySelector("[data-stamp]"), { rotate: 8, y: 80, autoAlpha: 0, duration: 1, ease: "back.out(1.4)", scrollTrigger: { trigger: root.current!.querySelector("[data-stamp]"), start: "top 85%", once: true } });
      gsap.fromTo(root.current!.querySelectorAll(".mark"), { "--mark": 0 }, { "--mark": 1, duration: 0.8, ease: "sprint", stagger: 0.2, scrollTrigger: { trigger: root.current!, start: "top 45%" } });
    });
    return () => mm.revert();
  }, { scope: root });

  return (
    <section id="por que existimos" ref={root} aria-labelledby="por que existimos-title" className="relative bg-white pb-28 pt-24 lg:pb-40 lg:pt-36">
      <div className="grid-ed">
        <p className="t-label col-span-full mb-8 flex items-center gap-3"><span className="t-num">01</span><span className="h-px w-10 bg-black" />por que existimos</p>
        <TextReveal as="h2" className="t-display col-span-full lg:col-span-10">
          <span id="por que existimos-title">um país em movimento.</span>
        </TextReveal>
      </div>
      <RaceLine variant="urban" className="my-14 h-[120px] lg:my-20 lg:h-[200px]" />
      <div className="grid-ed gap-y-8">
        <p data-read className="t-lead col-span-full text-[clamp(1.4rem,2.6vw,2.4rem)] leading-[1.25] lg:col-span-8 lg:col-start-3">
          Não importa de onde você vem. Quanto tempo você leva. Quantos quilômetros já percorreu.
        </p>
        <p data-read className="t-lead col-span-full lg:col-span-6 lg:col-start-3">Se você corre para vencer, para superar seus limites ou simplesmente para se sentir vivo.</p>
        <p data-read className="t-lead col-span-full lg:col-span-6 lg:col-start-6">
          Cada corredor carrega uma história. E chegou a hora de <span className="mark">conectar todas elas</span>.
        </p>
        <p data-read className="t-lead col-span-full lg:col-span-6 lg:col-start-3">Queremos um Brasil onde conquistas sejam reconhecidas, talentos sejam descobertos e oportunidades não dependam de onde você nasceu.</p>
        <p data-read className="t-lead col-span-full lg:col-span-6 lg:col-start-6">Onde cada corredor tenha uma identidade. Cada resultado tenha valor. E cada talento tenha a chance de ir mais longe.</p>
        <p data-read className="t-lead col-span-full lg:col-span-6 lg:col-start-3">Porque correr pode ser um ato individual. Mas transformar o esporte é um <span className="mark">movimento coletivo</span>.</p>
        <div className="col-span-full mt-6 lg:col-span-8 lg:col-start-5">
          <p className="t-h1">o pace é seu.<br />o movimento é <span className="mark">nosso.</span></p>
          <p className="mt-4 font-mono text-sm uppercase">nosso pace · powered by runz · #OMovimentoÉNosso</p>
        </div>
      </div>
    </section>
  );
}
