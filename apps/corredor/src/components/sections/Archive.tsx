"use client";
import { useRef, useState } from "react";
import { Flip, gsap, useGSAP } from "@/lib/motion/gsap";
import { MQ } from "@/lib/motion/breakpoints";
import { TextReveal } from "@/components/motion/TextReveal";
import { IdentityCard } from "@/features/identity/IdentityCard";
import { BRAND } from "@/config/brand";

export const ARCHIVE_FOLDERS = [
  { slug: "identidade", name: "Minha identidade" },
  { slug: "certificados", name: "Certificados" },
  { slug: "inscricoes", name: "Inscrições" },
  { slug: "resultados", name: "Resultados" },
  { slug: "fotografias", name: "Fotografias" },
  { slug: "outros", name: "Outros documentos" },
];

const DEMO_DOCS = [
  { t: "Certificado de conclusão", s: "exemplo · 21 km", n: "21" },
  { t: "Número de peito", s: "exemplo · nº 0000", n: "0000" },
  { t: "Comprovante de inscrição", s: "exemplo · PDF", n: "PDF" },
];

/**
 * 07 · Living Archive (referência de pasta kraft do Alex).
 * Pasta kraft com aba + ficha datilografada + crachá com a carteirinha preso por presilha + etiqueta serrilhada.
 * Scroll: a pasta desliza, o crachá desce balançando na presilha, a etiqueta entra por baixo.
 * Clique: as seis pastas internas se reorganizam (Flip) e a de certificados abre documentos ILUSTRATIVOS.
 */
export function Archive() {
  const root = useRef<HTMLElement>(null);
  const [laid, setLaid] = useState(false);
  const [open, setOpen] = useState(false);

  const { contextSafe } = useGSAP(() => {
    const q = gsap.utils.selector(root);
    const mm = gsap.matchMedia();
    mm.add(MQ.motionOk, () => {
      const tl = gsap.timeline({ scrollTrigger: { trigger: q("[data-folder-main]")[0]!, start: "top 75%", once: true } });
      tl.from(q("[data-folder-main]"), { x: -80, rotate: -3, autoAlpha: 0, duration: 0.9, ease: "race" })
        .from(q("[data-form-row]"), { autoAlpha: 0, x: -20, stagger: 0.08, duration: 0.4 }, "-=0.4")
        .from(q("[data-handwrite]"), { clipPath: "inset(0 100% 0 0)", stagger: 0.15, duration: 0.6, ease: "power1.inOut" }, "-=0.2")
        .from(q("[data-ticket]"), { x: 60, rotate: 20, autoAlpha: 0, duration: 0.6, ease: "back.out(1.6)" }, "-=0.6")
        .from(q("[data-badge]"), { y: -260, rotate: -18, autoAlpha: 0, duration: 0.7, ease: "power3.in" }, "-=0.4")
        .to(q("[data-badge]"), { keyframes: [{ rotate: 6, duration: 0.25 }, { rotate: -3, duration: 0.25 }, { rotate: 1, duration: 0.2 }, { rotate: 0, duration: 0.2 }], ease: "sine.inOut", transformOrigin: "50% -14%" });
    });
    return () => mm.revert();
  }, { scope: root });

  const layout = contextSafe(() => {
    const state = Flip.getState(root.current!.querySelectorAll("[data-sub]"));
    setLaid((v) => !v);
    requestAnimationFrame(() => Flip.from(state, { duration: 0.8, ease: "race", stagger: 0.04, absolute: true }));
  });
  const toggle = contextSafe(() => {
    setOpen((o) => !o);
    requestAnimationFrame(() => gsap.from(root.current!.querySelectorAll("[data-doc]"), { y: 40, autoAlpha: 0, rotate: (i) => (i - 1) * 4, stagger: 0.07, duration: 0.5, ease: "stride" }));
  });

  return (
    <section ref={root} aria-labelledby="archive-title" className="grain grain-light bg-paper py-24 lg:py-36">
      <div className="grid-ed gap-y-12">
        <div className="col-span-full lg:col-span-4">
          <p className="t-label mb-6 flex items-center gap-3"><span className="t-num">06</span><span className="h-px w-10 bg-black" />minha história</p>
          <TextReveal as="h2" className="t-h1"><span id="archive-title">sua história. nossa memória.</span></TextReveal>
          <p className="t-lead mt-6 max-w-md">Nenhuma conquista deveria ser esquecida. Certificados, inscrições, números de peito e fotografias num arquivo privado que só você acessa.</p>
          <p className="mt-4 font-mono text-xs uppercase text-black/75">disponível agora na área pessoal · documentos médicos ou civis não são pedidos no cadastro</p>
        </div>

        {/* Pasta kraft */}
        <div className="col-span-full lg:col-span-7 lg:col-start-6">
          <div data-folder-main className="relative mx-auto max-w-[640px]">
            <div aria-hidden className="absolute -right-3 top-10 h-[88%] w-10 bg-kraft-deep [clip-path:polygon(0_0,100%_4%,100%_96%,0_100%)]" />
            <div aria-hidden className="absolute -top-6 right-16 h-8 w-32 bg-kraft [clip-path:polygon(10%_0,90%_0,100%_100%,0_100%)]" />
            <div className="relative bg-kraft p-6 pb-8 text-black shadow-[0_30px_60px_-30px_rgba(0,0,0,.45)] sm:p-9">
              <p className="font-mono text-xs leading-tight">edição 2027.<br />{BRAND.name} club running club</p>
              <p className="mt-6 max-w-[60%] text-[clamp(2.2rem,5vw,3.6rem)] font-black leading-[0.9] tracking-[-0.04em]">Arquivo<br />Esportivo</p>

              {/* Etiqueta serrilhada */}
              <div data-ticket aria-hidden className="absolute right-[34%] top-[26%] hidden rotate-[-14deg] sm:block">
                <div className="serrated bg-[#F5C6D8] px-6 py-3 font-mono text-black">
                  <p className="text-lg font-bold tracking-wide">({BRAND.name.toUpperCase()}, EST 2027)</p>
                  <p className="text-[10px] uppercase tracking-widest">ritmo · constância · brasil</p>
                </div>
              </div>

              {/* Crachá com presilha */}
              <div data-badge className="relative ml-auto mt-6 w-[min(100%,330px)] origin-top sm:absolute sm:right-[-6%] sm:top-[18%] sm:mt-0">
                <svg aria-hidden viewBox="0 0 60 90" className="absolute -top-[52px] left-1/2 z-10 h-[78px] w-[52px] -translate-x-1/2">
                  <rect x="18" y="0" width="24" height="50" rx="4" fill="#d9dde2" stroke="#9aa1a8" />
                  <rect x="23" y="8" width="14" height="22" rx="7" fill="none" stroke="#9aa1a8" strokeWidth="2" />
                  <circle cx="30" cy="62" r="9" fill="#c9ced4" stroke="#8e959c" strokeWidth="2" />
                  <rect x="26" y="68" width="8" height="22" fill="#d9dde2" stroke="#9aa1a8" />
                </svg>
                <div className="rounded-[10px] border border-white/70 bg-white/55 p-2.5 shadow-[0_18px_30px_-12px_rgba(0,0,0,.45)] backdrop-blur-[1px]">
                  <div className="mx-auto mb-2 h-2 w-14 rounded-full bg-black/10" />
                  <IdentityCard illustrative data={{ name: "seu nome esportivo", place: "sua cidade · UF", registrationNumber: "26-000000-0", issuedAt: null, entryYear: 2027, founderNumber: 1, status: "ILUSTRATIVA", photoUrl: null, qrSvg: null }} />
                </div>
              </div>

              {/* Ficha datilografada */}
              <dl className="relative mt-8 max-w-[440px] border border-black font-mono text-sm sm:mt-24">
                {[
                  ["atleta", "seu nome aqui"],
                  ["registro", "26-000000-0"],
                  ["meu lema", "movimento organiza"],
                ].map(([k, v]) => (
                  <div data-form-row key={k} className="flex items-baseline gap-3 border-b border-black px-4 py-3 last:border-b-0">
                    <dt className="shrink-0">{k}:</dt>
                    <dd data-handwrite className="font-hand text-2xl leading-none text-cobalt">{v}</dd>
                  </div>
                ))}
              </dl>
              <p className="mt-6 text-right font-mono text-[11px] uppercase">{BRAND.name} · arquivo pessoal · privado</p>
            </div>
          </div>

          {/* Pastas internas */}
          <div className="mt-14 flex items-center justify-between gap-4">
            <p className="font-mono text-sm uppercase">6 pastas criadas para você</p>
            <button type="button" onClick={layout} aria-expanded={laid} className="min-h-12 border border-black px-4 text-sm font-bold">{laid ? "empilhar" : "espalhar as pastas"}</button>
          </div>
          <div className={laid ? "mt-6 grid grid-cols-2 gap-4 md:grid-cols-3" : "relative mt-6 h-[230px]"}>
            {ARCHIVE_FOLDERS.map((f, i) => (
              <button key={f.slug} type="button" data-sub data-flip-id={f.slug} onClick={f.slug === "certificados" ? toggle : undefined}
                aria-expanded={f.slug === "certificados" ? open : undefined}
                className={`relative flex aspect-[4/3] flex-col justify-end bg-kraft p-4 text-left text-black shadow-[0_10px_20px_-12px_rgba(0,0,0,.5)] ${laid ? "" : "absolute left-[8%] w-[62%]"} ${f.slug === "certificados" ? "cursor-pointer" : "cursor-default"}`}
                style={laid ? undefined : { top: i * 16, left: `${8 + i * 4}%`, transform: `rotate(${(i - 2.5) * 1.6}deg)`, zIndex: i }}>
                <span aria-hidden className="absolute -top-3 h-4 w-20 bg-kraft [clip-path:polygon(10%_0,90%_0,100%_100%,0_100%)]" style={{ left: `${12 + (i % 3) * 22}%` }} />
                <span className="font-mono text-[11px] uppercase">pasta {String(i + 1).padStart(2, "0")}</span>
                <span className="text-lg font-black leading-tight">{f.name}</span>
                {f.slug === "certificados" && <span className="mt-2 font-mono text-[11px] uppercase text-cobalt">{open ? "fechar demonstração" : "abrir demonstração →"}</span>}
              </button>
            ))}
          </div>
          {open && (
            <div className="mt-6 grid grid-cols-3 gap-3" aria-label="Documentos ilustrativos">
              {DEMO_DOCS.map((d) => (
                <figure key={d.t} data-doc className="border border-black bg-white p-3">
                  <div className="flex aspect-[3/4] items-end bg-paper p-2"><span className="text-4xl font-black italic">{d.n}</span></div>
                  <figcaption className="mt-2 text-xs"><strong className="block">{d.t}</strong><span className="font-mono text-black/70">{d.s}</span></figcaption>
                </figure>
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
