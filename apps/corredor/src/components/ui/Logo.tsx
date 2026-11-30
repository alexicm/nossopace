import Image from "next/image";
import { BRAND } from "@/config/brand";

/**
 * Marca "nossopace." (tipográfica, Be Vietnam Pro black itálico) + assinatura "powered by RUNZ".
 * tone="light" para fundos escuros. compact esconde a assinatura (header mobile, carteirinha).
 */
export function Logo({ tone = "dark", className = "", compact = false }: { tone?: "dark" | "light" | "color"; className?: string; compact?: boolean }) {
  const light = tone === "light";
  return (
    <span className={`inline-flex items-end gap-2 leading-none ${className}`} aria-label={`${BRAND.name}, powered by ${BRAND.poweredBy}`} role="img">
      <span aria-hidden className={`text-[1.45em] font-black italic lowercase tracking-[-0.05em] ${light ? "text-white" : "text-black"}`}>
        nosso<span className={light ? "text-acid" : "text-black"}>pace</span><span className="text-pink">.</span>
      </span>
      {!compact && (
        <span aria-hidden className={`mb-[0.2em] hidden items-center gap-1 font-mono text-[0.5em] uppercase tracking-wider sm:inline-flex ${light ? "text-white/80" : "text-black/70"}`}>
          powered by
          <Image src={light ? BRAND.logos.dark : BRAND.logos.light} alt="" width={651} height={263} className="h-[1.1em] w-auto" />
        </span>
      )}
    </span>
  );
}
