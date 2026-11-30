"use client";
import { gsap, SplitText } from "./gsap";

/** Revelação de título por linhas mascaradas. Retorna o SplitText (revertido pelo contexto do useGSAP). */
export function revealLines(el: Element, opts: { delay?: number; stagger?: number; scrollTrigger?: ScrollTrigger.Vars } = {}) {
  return SplitText.create(el, {
    type: "lines",
    mask: "lines",
    autoSplit: true,
    linesClass: "split-line",
    onSplit: (self) =>
      gsap.from(self.lines, { yPercent: 115, duration: 1, ease: "race", stagger: opts.stagger ?? 0.08, delay: opts.delay ?? 0, scrollTrigger: opts.scrollTrigger }),
  });
}

/** Sublinhado de marcação (.mark) desenhado da esquerda. */
export function drawMarks(scope: Element, trigger?: ScrollTrigger.Vars) {
  return gsap.fromTo(scope.querySelectorAll(".mark"), { "--mark": 0 }, { "--mark": 1, duration: 0.7, ease: "sprint", stagger: 0.15, scrollTrigger: trigger });
}
