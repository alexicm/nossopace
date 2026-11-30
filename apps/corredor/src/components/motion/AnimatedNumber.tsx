"use client";
import { useRef } from "react";
import { gsap, useGSAP } from "@/lib/motion/gsap";
import { MQ } from "@/lib/motion/breakpoints";

/** Número que conta até o valor REAL recebido do servidor ao entrar na tela. */
export function AnimatedNumber({ value, className = "" }: { value: number; className?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  useGSAP(() => {
    const mm = gsap.matchMedia();
    mm.add(MQ.motionOk, () => {
      const o = { v: 0 };
      gsap.to(o, { v: value, duration: 1.4, ease: "sprint", scrollTrigger: { trigger: ref.current!, start: "top 85%", once: true }, onUpdate: () => { ref.current!.textContent = Math.round(o.v).toLocaleString("pt-BR"); } });
    });
    return () => mm.revert();
  }, { dependencies: [value] });
  return <span ref={ref} className={`t-num ${className}`}>{value.toLocaleString("pt-BR")}</span>;
}
