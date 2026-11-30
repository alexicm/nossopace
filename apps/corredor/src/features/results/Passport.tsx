"use client";
import { useRef } from "react";
import { gsap, useGSAP } from "@/lib/motion/gsap";
import { MQ } from "@/lib/motion/breakpoints";
import type { Badge } from "./badges";

const TONE: Record<Badge["tone"], { ring: string; fill: string; text: string }> = {
  cobalt: { ring: "#1D3FD8", fill: "#1D3FD8", text: "#FFFFFF" },
  sun: { ring: "#C79300", fill: "#FFC629", text: "#000000" },
  pink: { ring: "#FF025A", fill: "#FF025A", text: "#000000" },
  acid: { ring: "#6F9600", fill: "#B8F705", text: "#000000" },
  flag: { ring: "#0A9A4A", fill: "#0A9A4A", text: "#FFFFFF" },
  black: { ring: "#000000", fill: "#000000", text: "#FFFFFF" },
};

/** Um carimbo do passaporte. Bloqueado: contorno tracejado neutro + regra. Desbloqueado: tinta colorida. */
export function Stamp({ b, size = 96 }: { b: Badge; size?: number }) {
  const t = TONE[b.tone];
  const id = `st-${b.id}`;
  return (
    <svg viewBox="0 0 120 120" width={size} height={size} aria-hidden className="shrink-0">
      <defs><path id={id} d="M 18 60 A 42 42 0 0 1 102 60" /></defs>
      <g transform={b.unlocked ? `rotate(${(b.id.charCodeAt(0) % 5) * 3 - 6} 60 60)` : undefined}>
        <circle cx="60" cy="60" r="56" fill="none" stroke={b.unlocked ? t.ring : "#B5B5B5"} strokeWidth="3" strokeDasharray={b.unlocked ? "10 3 2 3" : "4 4"} />
        <circle cx="60" cy="60" r="40" fill={b.unlocked ? t.fill : "transparent"} stroke={b.unlocked ? t.ring : "#C9C9C9"} strokeWidth="2" strokeDasharray={b.unlocked ? undefined : "3 3"} />
        <text fontFamily="var(--font-mono), monospace" fontSize="9" fontWeight="700" letterSpacing="2" fill={b.unlocked ? t.ring : "#9A9A9A"}>
          <textPath href={`#${id}`} startOffset="50%" textAnchor="middle">{b.sub.toUpperCase()}</textPath>
        </text>
        <text x="60" y={b.label.length > 4 ? 66 : 70} textAnchor="middle" fontFamily="var(--font-vietnam), sans-serif" fontWeight="900" fontStyle="italic"
          fontSize={b.label.length > 5 ? 17 : b.label.length > 3 ? 21 : 27} letterSpacing="-1" fill={b.unlocked ? t.text : "#A8A8A8"}>{b.label}</text>
      </g>
    </svg>
  );
}

export function Passport({ badges, compact = false }: { badges: Badge[]; compact?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  useGSAP(() => {
    const mm = gsap.matchMedia();
    mm.add(MQ.motionOk, () => {
      gsap.from(ref.current!.querySelectorAll("[data-unlocked='true'] svg"), { scale: 1.8, rotate: -25, autoAlpha: 0, stagger: 0.08, duration: 0.35, ease: "power4.in", delay: 0.2 });
    });
    return () => mm.revert();
  }, { scope: ref });
  const groups: Array<[Badge["group"], string]> = [["distancia", "distâncias"], ["especial", "especiais"]];
  const total = badges.filter((b) => b.unlocked).length;
  return (
    <div ref={ref}>
      <p className="inline-flex items-center gap-2 bg-black px-3 py-1.5 font-mono text-xs font-bold uppercase text-white">
        <span className="size-2 bg-acid" aria-hidden />{total} de {badges.length} carimbados
      </p>
      {groups.map(([g, label]) => {
        const list = badges.filter((b) => b.group === g);
        return (
          <section key={g} className="mt-6" aria-label={label}>
            <div className="flex items-baseline justify-between border-b border-black/15 pb-2">
              <h3 className="t-label">{label}</h3>
              <span className="t-num font-mono text-xs">{list.filter((b) => b.unlocked).length}/{list.length}</span>
            </div>
            <ul className={`mt-4 grid gap-3 ${compact ? "grid-cols-4" : "grid-cols-3 sm:grid-cols-4 lg:grid-cols-7"}`}>
              {list.map((b) => (
                <li key={b.id} data-unlocked={b.unlocked} className="group relative flex flex-col items-center text-center">
                  <Stamp b={b} size={compact ? 72 : 96} />
                  <span className="sr-only">{`${b.label} ${b.sub}: ${b.unlocked ? "carimbado" : "ainda não"}. ${b.rule}`}</span>
                  {!compact && (
                    <span aria-hidden className="mt-2 text-[11px] leading-tight text-black/70">{b.unlocked ? (b.unlockedAt ? new Date(b.unlockedAt + "T12:00").toLocaleDateString("pt-BR") : "carimbado") : b.rule}</span>
                  )}
                </li>
              ))}
            </ul>
          </section>
        );
      })}
      <p className="mt-6 text-xs text-black/70">Carimbos só contam resultados reivindicados e validados. Regras públicas e iguais para todos.</p>
    </div>
  );
}
