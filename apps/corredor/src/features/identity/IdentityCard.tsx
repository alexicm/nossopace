import { forwardRef } from "react";
import { BRAND } from "@/config/brand";
import { Postmark } from "./Postmark";

export interface CardData {
  name: string;
  place: string | null;
  registrationNumber: string;
  issuedAt: string | null; // dd/mm/aaaa
  entryYear: number;
  founderNumber: number | null;
  status: "ATIVA" | "SUSPENSA" | "REVOGADA" | "ILUSTRATIVA";
  photoUrl: string | null;
  qrSvg: string | null; // SVG do QR (gerado no servidor) ou null
}

/**
 * Identidade esportiva (proporção ID-1, 85,6 × 54 mm). Base preta, tipografia branca,
 * detalhes em verde ácido e pink. Cada parte tem data-part para a montagem (Flip/ScrollTrigger).
 * NUNCA mostra CPF, nascimento ou e-mail.
 */
export const IdentityCard = forwardRef<HTMLDivElement, { data: CardData; side?: "front" | "back"; className?: string; illustrative?: boolean }>(
  function IdentityCard({ data, side = "front", className = "", illustrative = false }, ref) {
    return (
      <div
        ref={ref}
        className={`relative aspect-[1.586/1] w-full select-none overflow-hidden bg-black text-white [container-type:inline-size] ${className}`}
        role="img"
        aria-label={`${illustrative ? "Exemplo ilustrativo de " : ""}identidade esportiva de ${data.name}, registro ${data.registrationNumber}${data.place ? `, ${data.place}` : ""}`}
      >
        {side === "front" ? <Front data={data} illustrative={illustrative} /> : <Back data={data} />}
      </div>
    );
  },
);

function Front({ data, illustrative }: { data: CardData; illustrative: boolean }) {
  return (
    <div className="absolute inset-0" aria-hidden>
      <svg className="absolute inset-0 h-full w-full" viewBox="0 0 1000 630" preserveAspectRatio="none">
        <path data-part="raceline" d="M -10 520 C 250 380, 420 640, 690 450 S 940 300, 1010 360" stroke="#B8F705" strokeWidth="3" fill="none" vectorEffect="non-scaling-stroke" />
      </svg>
      <div className="absolute left-[3.6cqi] top-[3.6cqi] flex items-center gap-[1.4cqi]" data-part="brand">
        <span className="text-[3.6cqi] font-black italic leading-none tracking-[-0.05em]">nosso<span className="text-acid">pace</span><span className="text-pink">.</span></span><span className="font-mono text-[1.2cqi] uppercase text-white/60">powered by runz</span>
      </div>
      <div className="absolute right-[3.6cqi] top-[3.8cqi] flex items-center gap-[1.4cqi] text-[1.5cqi] uppercase tracking-[0.2em] text-white/70" data-part="label">
        {BRAND.credentialName}
      </div>
      <div data-part="photo" className="absolute left-[3.6cqi] top-[12cqi] aspect-square w-[27cqi] overflow-hidden bg-graphite">
        {data.photoUrl ? (
          <img src={data.photoUrl} alt="" className="h-full w-full object-cover grayscale contrast-125" />
        ) : (
          <div className="flex h-full w-full items-end bg-graphite p-[2cqi]">
            <span className="text-[16cqi] font-black italic leading-[0.8] text-acid">{data.name.trim().slice(0, 1).toLowerCase() || "r"}</span>
          </div>
        )}
      </div>
      <div data-part="postmark" className="pointer-events-none absolute left-[17cqi] top-[30cqi] w-[44cqi] -rotate-[8deg] mix-blend-screen">
        <Postmark year={data.entryYear} city={data.place?.split(" · ")[0] ?? null} />
      </div>
      {data.founderNumber !== null && (
        <div data-part="founder" className="absolute left-[3.6cqi] top-[40.5cqi] bg-pink px-[1.2cqi] py-[0.5cqi] text-[1.5cqi] font-bold uppercase tracking-[0.14em] text-black">
          fundador nº {data.founderNumber.toLocaleString("pt-BR")}
        </div>
      )}
      <div className="absolute left-[34.5cqi] right-[3.6cqi] top-[12cqi]">
        <p data-part="name" className="text-[6.2cqi] font-black italic lowercase leading-[0.92] tracking-[-0.04em] [overflow-wrap:anywhere]">{data.name.toLowerCase()}</p>
        <p data-part="city" className="mt-[1.4cqi] font-serif text-[2.4cqi] text-offwhite">{data.place ?? "Brasil"}</p>
      </div>
      <div className="absolute bottom-[8cqi] left-[34.5cqi]">
        <p className="text-[1.3cqi] uppercase tracking-[0.22em] text-white/50">registro</p>
        <p data-part="number" className="t-num text-[5.4cqi] font-black leading-none tracking-[0.02em] text-acid">{data.registrationNumber}</p>
        <p data-part="meta" className="mt-[1cqi] text-[1.45cqi] text-white/60">
          {data.issuedAt ? `emitida ${data.issuedAt} · ` : ""}desde <span data-part="year">{data.entryYear}</span> · {data.status.toLowerCase()}
        </p>
      </div>
      <div data-part="qr" className="absolute bottom-[8cqi] right-[3.6cqi] w-[14cqi] bg-black">
        {data.qrSvg ? <div className="[&_svg]:h-auto [&_svg]:w-full" dangerouslySetInnerHTML={{ __html: data.qrSvg }} /> : <div className="aspect-square w-full border border-white/30" />}
      </div>
      <p className="absolute bottom-[3cqi] left-[3.6cqi] right-[3.6cqi] text-[1.2cqi] text-white/60">
        {illustrative ? "Exemplo ilustrativo. " : ""}
        {BRAND.credentialDisclaimer}
      </p>
    </div>
  );
}

function Back({ data }: { data: CardData }) {
  return (
    <div className="absolute inset-0 flex flex-col justify-between p-[4cqi]" aria-hidden>
      <div className="flex items-start justify-between">
        <p className="max-w-[60cqi] text-[4.2cqi] font-black italic lowercase leading-[0.95] tracking-[-0.03em]">o pace é seu.<br />o movimento é nosso.</p>
        <img src={BRAND.mascot.poses} alt="" className="h-[18cqi] w-auto object-contain" />
      </div>
      <div className="grid grid-cols-3 gap-[2cqi] border-t border-white/15 pt-[2cqi] text-[1.5cqi] text-white/70">
        <div><p className="uppercase tracking-[0.18em] text-white/60">registro</p><p className="t-num mt-[0.6cqi] text-[2.4cqi] font-bold text-white">{data.registrationNumber}</p></div>
        <div><p className="uppercase tracking-[0.18em] text-white/60">verificação</p><p className="mt-[0.6cqi]">Escaneie o QR da frente. A página mostra só dados públicos autorizados.</p></div>
        <div><p className="uppercase tracking-[0.18em] text-white/60">natureza</p><p className="mt-[0.6cqi]">{BRAND.credentialDisclaimer}</p></div>
      </div>
    </div>
  );
}
