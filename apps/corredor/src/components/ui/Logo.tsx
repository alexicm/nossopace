import Image from "next/image";
import { BRAND } from "@/config/brand";

/**
 * Marca "nossopace." (tipográfica, Be Vietnam Pro black itálico) + assinatura "powered by RUNZ".
 * tone="light" para fundos escuros. compact esconde a assinatura (header mobile, carteirinha).
 */
export function Logo({ tone = "dark", className = "", compact = false }: { tone?: "dark" | "light" | "color"; className?: string; compact?: boolean }) {
  const light = tone === "light";
  return (
    <span className={`inline-flex flex-col items-end leading-none ${className}`} aria-label={`${BRAND.name}, powered by ${BRAND.poweredBy}`} role="img">
      <span aria-hidden className={`text-[1.45em] font-black italic lowercase tracking-[-0.05em] ${light ? "text-white" : "text-black"}`}>
        nosso<span className={light ? "text-acid" : "text-black"}>pace</span><span className="text-pink">.</span>
      </span>
      {!compact && (
        // Assinatura sutil, logo abaixo do nome e alinhada ao fim ("pace."): pequena e discreta.
        <span aria-hidden className={`mt-[0.3em] inline-flex items-center gap-[0.35em] text-[0.42em] font-medium lowercase tracking-[0.04em] ${light ? "text-white/55" : "text-black/50"}`}>
          powered by
          <Image src={light ? BRAND.logos.dark : BRAND.logos.light} alt="" width={651} height={263} className="h-[1.05em] w-auto opacity-80" />
        </span>
      )}
    </span>
  );
}
