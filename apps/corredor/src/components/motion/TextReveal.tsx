"use client";
import { createElement, useRef } from "react";
import { gsap, SplitText, useGSAP } from "@/lib/motion/gsap";
import { MQ } from "@/lib/motion/breakpoints";

/**
 * Revela um título por linhas mascaradas ao entrar na tela. Texto acessível (aria do SplitText).
 * Sem movimento: o texto fica estático e legível.
 */
export function TextReveal({ as = "h2", className = "", children, start = "top 85%", delay = 0 }: { as?: "h1" | "h2" | "h3" | "p"; className?: string; children: React.ReactNode; start?: string; delay?: number }) {
  const ref = useRef<HTMLElement>(null);
  useGSAP(() => {
    const mm = gsap.matchMedia();
    mm.add(MQ.motionOk, () => {
      SplitText.create(ref.current!, {
        type: "lines",
        mask: "lines",
        autoSplit: true,
        onSplit: (self) => gsap.from(self.lines, { yPercent: 110, duration: 1, ease: "race", stagger: 0.09, delay, scrollTrigger: { trigger: ref.current!, start, once: true } }),
      });
    });
    return () => mm.revert();
  }, { scope: ref });
  return createElement(as, { ref, className }, children);
}
