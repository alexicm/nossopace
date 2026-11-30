"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import QRCode from "qrcode";
import { Flip, gsap, SplitText, useGSAP } from "@/lib/motion/gsap";
import { MQ } from "@/lib/motion/breakpoints";
import { BRAND } from "@/config/brand";
import { IdentityCard } from "@/features/identity/IdentityCard";
import type { IssuedIdentity } from "./service";

/**
 * IDENTITY ISSUANCE · a emissão.
 * 1. Os dados preenchidos aparecem soltos, como fichas (nome, cidade, foto).
 * 2. Cada ficha voa até seu lugar na carteirinha (Flip.fit).
 * 3. O número de registro é "cronometrado" (contagem rápida até o valor real).
 * 4. A Race Line atravessa a carteirinha; o QR acende.
 * 5. "agora, seu corre tem identidade." (SplitText) + ações reais.
 * Rápida (~3,2 s), pulável, e com movimento reduzido mostra o resultado final direto.
 */
export function Issuance({ id }: { id: IssuedIdentity }) {
  const root = useRef<HTMLDivElement>(null);
  const [qr, setQr] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [shareMsg, setShareMsg] = useState<string | null>(null);
  const photoUrl = id.hasPhoto ? `/api/photo/${id.athleteId}` : null;
  const place = id.city ? `${id.city} · ${id.uf}` : null;

  useEffect(() => {
    QRCode.toString(`${BRAND.domain}/verificar/${id.verificationToken}`, { type: "svg", margin: 0, color: { dark: "#FFFFFF", light: "#000000" } }).then(setQr);
    sessionStorage.removeItem("rz_cep");
  }, [id.verificationToken]);

  const { contextSafe } = useGSAP(() => {
    if (!qr) return;
    const q = gsap.utils.selector(root);
    const mm = gsap.matchMedia();
    mm.add(MQ.motionOk, () => {
      const tl = gsap.timeline({ defaults: { ease: "race" }, onComplete: () => setDone(true) });
      tl.from(q("[data-chip]"), { autoAlpha: 0, y: 30, rotate: (i) => (i % 2 ? 5 : -5), stagger: 0.08, duration: 0.5 })
        .from(q("[data-card-wrap]"), { autoAlpha: 0, scale: 0.92, rotateX: 20, duration: 0.6 }, "<0.2")
        .set(q("[data-card-wrap] [data-part]"), { autoAlpha: 0 })
        .addLabel("fly", "+=0.15");
      q("[data-chip]").forEach((chip, i) => {
        const key = (chip as HTMLElement).dataset.chip!;
        const target = q(`[data-card-wrap] [data-part='${key}']`)[0];
        if (!target) return;
        tl.to(chip, { ...(Flip.fit(chip, target, { scale: true, getVars: true }) as gsap.TweenVars), rotate: 0, duration: 0.55, ease: "power3.inOut" }, `fly+=${i * 0.12}`)
          .set(chip, { autoAlpha: 0 })
          .set(target, { autoAlpha: 1 });
      });
      tl.to(q("[data-card-wrap] [data-part]:not([data-part='number']):not([data-part='qr']):not([data-part='raceline'])"), { autoAlpha: 1, duration: 0.3, stagger: 0.03 }, "fly+=0.45")
        .set(q("[data-card-wrap] [data-part='number']"), { autoAlpha: 1 }, "fly+=0.7");
      const numEl = q("[data-card-wrap] [data-part='number']")[0] as HTMLElement;
      const final = id.registrationNumber;
      const counter = { p: 0 };
      tl.to(counter, {
        p: 1, duration: 0.7, ease: "power2.out",
        onUpdate: () => { numEl.textContent = final.replace(/\d/g, (d, i) => (counter.p > i / final.length + 0.2 ? d : String(Math.floor(Math.random() * 10)))); },
        onComplete: () => { numEl.textContent = final; },
      }, "fly+=0.7")
        .set(q("[data-card-wrap] [data-part='raceline']"), { autoAlpha: 1 })
        .fromTo(q("[data-card-wrap] [data-part='raceline']"), { drawSVG: "0%" }, { drawSVG: "100%", duration: 0.7, ease: "power2.inOut" }, "-=0.2")
        .fromTo(q("[data-card-wrap] [data-part='qr']"), { autoAlpha: 0, scale: 0.6 }, { autoAlpha: 1, scale: 1, duration: 0.35, ease: "back.out(2)" }, "-=0.4")
        .to(q("[data-card-wrap]"), { rotate: -2, duration: 0.5, ease: "stride" }, "-=0.2");
      SplitText.create(q("[data-issued-title]")[0]!, {
        type: "lines,words", mask: "lines",
        onSplit: (s) => { const t = gsap.from(s.words, { yPercent: 120, stagger: 0.05, duration: 0.7, ease: "sprint" }); tl.add(t, "-=0.5"); return t; },
      });
      tl.from(q("[data-actions] > *"), { autoAlpha: 0, y: 16, stagger: 0.06, duration: 0.4 }, "-=0.3");
    });
    mm.add(MQ.reduce, () => setDone(true));
    return () => mm.revert();
  }, { scope: root, dependencies: [qr] });

  const skip = contextSafe(() => {
    gsap.globalTimeline.getChildren(false, true, true).forEach((t) => t.progress(1));
    setDone(true);
  });

  async function share() {
    const res = await fetch("/api/identity/card?format=png&variant=social&inline=1");
    const blob = await res.blob();
    const file = new File([blob], `identidade-${id.registrationNumber}.png`, { type: "image/png" });
    const text = `fiz minha carteirinha de corredor no Nosso Pace. faça a sua, é grátis: ${BRAND.domain}`;
    if (navigator.canShare?.({ files: [file] })) {
      await navigator.share({ files: [file], text }).catch(() => {});
    } else {
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = file.name;
      a.click();
      setShareMsg("Imagem baixada. Publique nas suas redes.");
    }
  }

  return (
    <div ref={root} className="grid min-h-[100svh] place-items-center bg-black px-[var(--margin)] py-20 text-white">
      <div className="w-full max-w-3xl">
        {!done && (
          <button onClick={skip} className="t-label fixed right-[var(--margin)] top-6 z-10 min-h-12 px-3 text-white/60">pular animação</button>
        )}
        <div className="relative mb-10 flex flex-wrap gap-3" aria-hidden>
          {photoUrl && <img data-chip="photo" src={photoUrl} alt="" className="size-24 object-cover grayscale contrast-125" />}
          <span data-chip="name" className="bg-white px-3 py-2 text-2xl font-black italic lowercase text-black">{id.name.toLowerCase()}</span>
          {place && <span data-chip="city" className="border border-white/40 px-3 py-2 font-serif text-lg">{place}</span>}
        </div>
        <div data-card-wrap style={{ perspective: 1000 }}>
          <IdentityCard
            data={{ name: id.name, place, registrationNumber: id.registrationNumber, issuedAt: new Date(id.issuedAt).toLocaleDateString("pt-BR"), entryYear: id.entryYear, founderNumber: id.founderNumber, status: "ATIVA", photoUrl, qrSvg: qr }}
          />
        </div>
        <h1 data-issued-title className="t-display mt-12">pronto! sua carteirinha chegou.</h1>
        {id.founderNumber && <p className="mt-4 font-serif text-lg text-white/75">Você é o fundador nº {id.founderNumber.toLocaleString("pt-BR")}: está entre os 10 mil primeiros.</p>}
        <div data-actions className="mt-10 grid gap-3 sm:grid-cols-2">
          <Link href="/minha-conta/resultados" className="flex h-14 items-center justify-between bg-white px-5 font-black text-black">Colocar minhas marcas <span className="size-2 bg-acid" /></Link>
          <a href="/api/identity/card?format=png" className="flex h-14 items-center justify-between border border-white/40 px-5 font-bold">Salvar no celular <span aria-hidden>↓</span></a>
          <button onClick={share} className="flex h-14 items-center justify-between border border-white/40 px-5 text-left font-bold">Mostrar para os amigos <span aria-hidden>↗</span></button>
          <Link href="/minha-conta/identidade" className="flex h-14 items-center justify-between border border-white/40 px-5 font-bold">Ver minha carteirinha <span aria-hidden>→</span></Link>
        </div>
        <p aria-live="polite" className="mt-4 text-sm text-acid">{shareMsg}</p>
        <p className="mt-6 text-xs text-white/60">A imagem para postar não mostra CPF, data de nascimento nem e-mail.</p>
      </div>
    </div>
  );
}
