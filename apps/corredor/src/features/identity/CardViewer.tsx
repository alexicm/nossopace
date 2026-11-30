"use client";
import { useRef, useState } from "react";
import { gsap, useGSAP } from "@/lib/motion/gsap";
import { MQ } from "@/lib/motion/breakpoints";
import { IdentityCard, type CardData } from "./IdentityCard";

/** Carteirinha com rotação sutil (mouse) e frente/verso acessível por botão. */
export function CardViewer({ data }: { data: CardData }) {
  const ref = useRef<HTMLDivElement>(null);
  const [side, setSide] = useState<"front" | "back">("front");
  const { contextSafe } = useGSAP((_, cs) => {
    const mm = gsap.matchMedia();
    mm.add(`${MQ.fineHover} and ${MQ.motionOk}`, () => {
      const el = ref.current!;
      const rx = gsap.quickTo(el, "rotationX", { duration: 0.6, ease: "power3.out" });
      const ry = gsap.quickTo(el, "rotationY", { duration: 0.6, ease: "power3.out" });
      const move = cs!((e: PointerEvent) => { const r = el.getBoundingClientRect(); ry(((e.clientX - r.left) / r.width - 0.5) * 16); rx(-((e.clientY - r.top) / r.height - 0.5) * 12); });
      const leave = cs!(() => { rx(0); ry(0); });
      el.addEventListener("pointermove", move); el.addEventListener("pointerleave", leave);
      return () => { el.removeEventListener("pointermove", move); el.removeEventListener("pointerleave", leave); };
    });
    return () => mm.revert();
  }, { scope: ref });
  const flip = contextSafe(() => {
    if (window.matchMedia(MQ.reduce).matches) return setSide((s) => (s === "front" ? "back" : "front"));
    gsap.to(ref.current, { rotationY: 90, duration: 0.2, ease: "power2.in", onComplete: () => { setSide((s) => (s === "front" ? "back" : "front")); gsap.fromTo(ref.current, { rotationY: -90 }, { rotationY: 0, duration: 0.3, ease: "power2.out" }); } });
  });
  return (
    <div className="max-w-2xl" style={{ perspective: 1200 }}>
      <div ref={ref} className="will-change-transform"><IdentityCard data={data} side={side} /></div>
      <button type="button" onClick={flip} aria-pressed={side === "back"} className="mt-4 min-h-12 text-sm font-bold underline decoration-acid decoration-2 underline-offset-4">ver {side === "front" ? "verso" : "frente"}</button>
    </div>
  );
}
