"use client";
import { useRef } from "react";
import { gsap, useGSAP } from "@/lib/motion/gsap";
import { MQ } from "@/lib/motion/breakpoints";

/** Atração magnética discreta (só mouse fino e movimento permitido). */
export function Magnetic({ children, strength = 0.25 }: { children: React.ReactNode; strength?: number }) {
  const ref = useRef<HTMLDivElement>(null);
  useGSAP(
    (_, contextSafe) => {
      const el = ref.current!;
      const mm = gsap.matchMedia();
      mm.add(`${MQ.fineHover} and ${MQ.motionOk}`, () => {
        const xTo = gsap.quickTo(el, "x", { duration: 0.5, ease: "power3.out" });
        const yTo = gsap.quickTo(el, "y", { duration: 0.5, ease: "power3.out" });
        const move = contextSafe!((e: PointerEvent) => {
          const r = el.getBoundingClientRect();
          xTo((e.clientX - (r.left + r.width / 2)) * strength);
          yTo((e.clientY - (r.top + r.height / 2)) * strength);
        });
        const leave = contextSafe!(() => { xTo(0); yTo(0); });
        el.addEventListener("pointermove", move);
        el.addEventListener("pointerleave", leave);
        return () => { el.removeEventListener("pointermove", move); el.removeEventListener("pointerleave", leave); };
      });
      return () => mm.revert();
    },
    { scope: ref },
  );
  return <div ref={ref} className="inline-block will-change-transform">{children}</div>;
}
