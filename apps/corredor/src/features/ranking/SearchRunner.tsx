"use client";
import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { createPortal } from "react-dom";
import { gsap } from "@/lib/motion/gsap";

/**
 * Busca do ranking com "corrida de busca" de 5 segundos:
 * corredora em papel recortado (SVG desenhado aqui, ciclo de corrida procedural) no calçadão de Copacabana,
 * papéis com números de peito, cidades e tempos passando (os "dados" sendo lidos), linha de prova 0 → 42,195 km
 * e a fita de chegada rompendo no fim. Movimento reduzido: aviso simples e curto.
 */
const DURATION = 5;
const SCRAPS = ["nº 1043", "belém · PA", "0:47:35", "21 km", "porto alegre", "nº 207", "5 km", "manaus · AM", "1:52:08", "goiânia", "nº 3318", "42 km", "fortaleza", "0:23:49", "salvador · BA", "10 km", "curitiba", "nº 88", "3:56:41", "recife"];
const TICKS = ["0", "5", "10", "21,0975", "42,195"];

export function RankingSearch({ defaultValue, total, events }: { defaultValue: string; total: number; events: number }) {
  const router = useRouter();
  const [q, setQ] = useState(defaultValue);
  const [running, setRunning] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const skip = useRef<() => void>(() => {});

  const go = (query: string) => startTransition(() => router.push(`/ranking?q=${encodeURIComponent(query)}#busca-res`));

  return (
    <>
      <form
        action="/ranking"
        role="search"
        className="col-span-full flex max-w-3xl bg-white text-black lg:col-span-8"
        onSubmit={(e) => {
          const query = q.trim();
          if (!query) return; // vazio: comportamento normal
          e.preventDefault();
          router.prefetch(`/ranking?q=${encodeURIComponent(query)}`);
          // conta a busca (sem o texto pesquisado)
          void fetch("/api/analytics", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ name: "ranking_search", props: { len: query.length } }) }).catch(() => {});
          setRunning(query);
        }}
      >
        <label htmlFor="rk-q" className="sr-only">Nome do corredor ou da corrida</label>
        <input id="rk-q" name="q" value={q} onChange={(e) => setQ(e.target.value)} placeholder="procure seu nome ou uma corrida" className="h-16 min-w-0 flex-1 bg-transparent px-5 text-lg font-bold outline-none" />
        <button className="bg-black px-6 font-black text-white">buscar</button>
      </form>
      {(running || pending) && createPortal(
        <SearchStage
          query={running ?? q}
          total={total}
          events={events}
          onSkipRef={skip}
          onDone={() => { const query = running ?? q; setRunning(null); go(query); }}
        />,
        document.body,
      )}
    </>
  );
}

function SearchStage({ query, total, events, onDone, onSkipRef }: { query: string; total: number; events: number; onDone: () => void; onSkipRef: React.RefObject<() => void> }) {
  const root = useRef<HTMLDivElement>(null);
  const [msg, setMsg] = useState(0);
  const msgs = [
    `procurando “${query}”…`,
    `passando por ${total.toLocaleString("pt-BR")} chegadas…`,
    "olhando corridas do brasil inteiro…",
    `conferindo os tempos de ${events} ${events === 1 ? "corrida" : "corridas"}…`,
    "pronto! abrindo os resultados…",
  ];

  useEffect(() => {
    const el = root.current!;
    const q = gsap.utils.selector(el);
    document.documentElement.style.overflow = "hidden";
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let finished = false;
    const finish = () => { if (finished) return; finished = true; onDone(); };
    onSkipRef.current = finish;

    const ctx = gsap.context(() => {
      if (reduce) {
        gsap.delayedCall(1.2, finish);
        return;
      }
      // Entrada do palco
      gsap.from(el, { clipPath: "circle(0% at 50% 50%)", duration: 0.6, ease: "power3.out" });

      // Ciclo de corrida procedural (ângulos por seno), aplicado direto nos atributos do SVG
      const set = (sel: string, x: number, y: number, a: number) => q(sel)[0]?.setAttribute("transform", `translate(${x} ${y}) rotate(${a})`);
      const state = { p: 0 };
      const tick = () => {
        state.p += 0.24;
        const p = state.p;
        const leg = (ph: number, side: string) => {
          const thigh = -34 * Math.sin(ph);
          const shin = 18 + 52 * Math.max(0, Math.sin(ph - 1.9));
          set(`[data-thigh-${side}]`, 0, 0, thigh);
          set(`[data-shin-${side}]`, 0, 46, shin);
          set(`[data-foot-${side}]`, 0, 46, -shin * 0.35);
        };
        const arm = (ph: number, side: string) => {
          set(`[data-arm-${side}]`, 0, 0, 38 * Math.sin(ph));
          set(`[data-fore-${side}]`, 0, 34, -78 + 10 * Math.sin(ph));
        };
        leg(p, "a"); leg(p + Math.PI, "b");
        arm(p + Math.PI, "a"); arm(p, "b");
        set("[data-body]", 0, -5 * Math.abs(Math.cos(p)), 0);
        set("[data-pony]", 0, 0, 14 * Math.sin(p * 2));
      };
      gsap.ticker.add(tick);

      // Chão (calçadão) rolando + linhas de velocidade
      gsap.to(q("[data-ground]"), { backgroundPositionX: "-=240", duration: 0.6, ease: "none", repeat: -1 });
      gsap.fromTo(q("[data-speed]"), { x: "60vw" }, { x: "-60vw", duration: 0.5, ease: "none", repeat: -1, stagger: { each: 0.12, repeat: -1 } });

      // Papéis com "dados" passando
      q("[data-scrap]").forEach((s, i) => {
        gsap.fromTo(s, { x: "110vw", rotate: gsap.utils.random(-20, 20) }, {
          x: "-40vw", rotate: gsap.utils.random(-40, 40), duration: gsap.utils.random(1.4, 2.4), ease: "none", repeat: -1, delay: i * 0.22,
        });
      });

      // Linha de prova 0 → 42,195 km + mensagens + fita de chegada
      const tl = gsap.timeline({ onComplete: finish }); // a corredora segue correndo até a página nova abrir
      tl.fromTo(q("[data-progress]"), { scaleX: 0 }, { scaleX: 1, duration: DURATION - 0.4, ease: "power1.inOut" }, 0)
        .fromTo(q("[data-dot]"), { left: "0%" }, { left: "100%", duration: DURATION - 0.4, ease: "power1.inOut" }, 0);
      msgs.forEach((_, i) => tl.call(() => setMsg(i), [], i * ((DURATION - 0.6) / (msgs.length - 1))));
      tl.fromTo(q("[data-tape]"), { x: "60vw", autoAlpha: 1 }, { x: "0vw", duration: 0.9, ease: "power2.out" }, DURATION - 1.5)
        .to(q("[data-tape-l]"), { rotate: 6, scale: 1.15, duration: 0.25, yoyo: true, repeat: 1, ease: "power2.out" }, DURATION - 0.6)
        .fromTo(q("[data-confetti]"), { autoAlpha: 1, x: 0, y: 0, rotate: 0 }, {
          x: () => gsap.utils.random(-320, 320), y: () => gsap.utils.random(-300, 60), rotate: () => gsap.utils.random(-360, 360),
          duration: 0.9, ease: "power3.out", stagger: 0.005,
        }, DURATION - 0.6)
        .to(q("[data-runner]"), { x: "16vw", duration: 0.6, ease: "power2.in" }, DURATION - 0.6);
      return () => gsap.ticker.remove(tick);
    }, el);

    return () => { ctx.revert(); document.documentElement.style.overflow = ""; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div ref={root} role="dialog" aria-modal="true" aria-label="Buscando no ranking" style={{ position: "fixed" }} className="grain fixed inset-0 z-[70] flex flex-col overflow-hidden bg-cobalt text-white">
      {/* topo: o que está sendo procurado */}
      <div className="grid-ed pt-8">
        <p className="col-span-full font-mono text-xs uppercase tracking-wider text-white/90">nosso ranking · buscando</p>
        <p className="col-span-full mt-3">
          <span className="paper-cut inline-block max-w-full truncate bg-paper px-4 py-2 text-[clamp(1.6rem,4.5vw,3.4rem)] font-black italic leading-none text-black shadow-[4px_6px_0_rgba(0,0,0,.25)]" style={{ transform: "rotate(-1.5deg)" }}>
            {query}
          </span>
        </p>
      </div>

      {/* palco */}
      <div className="relative flex-1">
        {/* linhas de velocidade */}
        {[22, 34, 47, 58, 66].map((t, i) => (
          <span key={t} data-speed aria-hidden className="absolute left-1/2 h-[3px] rounded-full bg-white/60" style={{ top: `${t}%`, width: `${80 + i * 30}px` }} />
        ))}
        {/* papéis com dados */}
        {SCRAPS.map((s, i) => (
          <span key={s} data-scrap aria-hidden className={`paper-cut absolute left-0 whitespace-nowrap px-3 py-1.5 font-mono text-sm font-bold text-black shadow-[3px_4px_0_rgba(0,0,0,.25)] md:text-base ${i % 3 === 0 ? "bg-acid" : i % 3 === 1 ? "bg-paper" : "bg-white"}`}
            style={{ top: `${8 + ((i * 37) % 62)}%` }}>{s}</span>
        ))}

        {/* pórtico de chegada (entra no fim) */}
        <div data-tape aria-hidden className="pointer-events-none invisible absolute bottom-[23%] left-[calc(50%+90px)] z-20 h-[58%] md:left-[calc(50%+150px)]">
          <div className="absolute bottom-0 left-0 h-full w-3 bg-[repeating-linear-gradient(180deg,#111_0_12px,#F2EDE3_12px_24px)]" />
          <div data-tape-l className="paper-cut absolute left-[-70px] top-0 whitespace-nowrap bg-pink px-4 py-2 text-xl font-black italic text-black shadow-[4px_5px_0_rgba(0,0,0,.3)] md:text-3xl" style={{ transform: "rotate(-4deg)" }}>chegada</div>
        </div>
        {/* confete de papel */}
        {Array.from({ length: 28 }, (_, i) => (
          <span key={i} data-confetti aria-hidden className={`invisible absolute bottom-[45%] left-1/2 z-30 h-3 w-2 ${["bg-acid", "bg-pink", "bg-paper", "bg-sun"][i % 4]}`} />
        ))}

        {/* corredora */}
        <div data-runner className="absolute bottom-[22%] left-1/2 z-10 w-[min(46vw,260px)] -translate-x-1/2">
          <Runner />
        </div>

        {/* calçadão de Copacabana */}
        <div data-ground aria-hidden className="absolute inset-x-0 bottom-[14%] h-[9%] border-y-4 border-paper"
          style={{ backgroundColor: "#F2EDE3", backgroundImage: `url("data:image/svg+xml,${encodeURIComponent(WAVES)}")`, backgroundSize: "240px 100%", backgroundRepeat: "repeat-x" }} />
      </div>

      {/* linha de prova + mensagem */}
      <div className="grid-ed gap-y-4 pb-10">
        <p aria-live="polite" className="col-span-full text-center text-[clamp(1.2rem,2.6vw,2rem)] font-black italic">{msgs[msg]}</p>
        <div className="col-span-full">
          <div className="relative h-[6px] bg-white/25">
            <div data-progress className="absolute inset-0 origin-left bg-acid" />
            <span data-dot aria-hidden className="absolute top-1/2 h-5 w-5 -translate-x-1/2 -translate-y-1/2 rounded-full border-4 border-black bg-acid" />
          </div>
          <div className="mt-2 flex justify-between font-mono text-[11px]">{TICKS.map((t) => <span key={t}>{t}</span>)}</div>
        </div>
        <button type="button" onClick={() => onSkipRef.current?.()} className="col-span-full justify-self-center text-xs underline text-white/80">pular</button>
      </div>
    </div>
  );
}

/** Ondas do calçadão (preto sobre papel), um "azulejo" de 240px que se repete. */
const WAVES = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 60" preserveAspectRatio="none"><path d="M0 18 C30 2 60 2 90 18 S150 34 180 18 S230 2 240 10 L240 30 C210 22 190 40 160 36 S110 16 80 34 S20 40 0 30 Z" fill="#111"/></svg>`;

/** Corredora em papel recortado: cada parte tem contorno de papel (stroke claro por trás do preenchimento). */
function Runner() {
  const paper = { stroke: "#F2EDE3", strokeWidth: 7, paintOrder: "stroke" as const, strokeLinejoin: "round" as const };
  const skin = "#8A4B2C";
  const leg = (side: "a" | "b", dark: boolean) => (
    <g data-thigh-a={side === "a" ? "" : undefined} data-thigh-b={side === "b" ? "" : undefined}>
      <rect x="-10" y="-2" width="20" height="52" rx="10" fill={dark ? "#C2276E" : "#E8338B"} {...paper} />
      <g data-shin-a={side === "a" ? "" : undefined} data-shin-b={side === "b" ? "" : undefined} transform="translate(0 46)">
        <rect x="-8" y="0" width="16" height="50" rx="8" fill={dark ? "#6E3A22" : skin} {...paper} />
        <g data-foot-a={side === "a" ? "" : undefined} data-foot-b={side === "b" ? "" : undefined} transform="translate(0 46)">
          <path d="M-10 -2 h18 q14 2 16 12 h-34 z" fill="#B8F705" {...paper} />
        </g>
      </g>
    </g>
  );
  const arm = (side: "a" | "b", dark: boolean) => (
    <g data-arm-a={side === "a" ? "" : undefined} data-arm-b={side === "b" ? "" : undefined}>
      <rect x="-7" y="-2" width="14" height="40" rx="7" fill={dark ? "#6E3A22" : skin} {...paper} />
      <g data-fore-a={side === "a" ? "" : undefined} data-fore-b={side === "b" ? "" : undefined} transform="translate(0 34)">
        <rect x="-6" y="0" width="12" height="34" rx="6" fill={dark ? "#6E3A22" : skin} {...paper} />
        <circle cx="0" cy="36" r="8" fill={dark ? "#6E3A22" : skin} {...paper} />
      </g>
    </g>
  );
  return (
    <svg viewBox="0 0 220 280" className="h-auto w-full overflow-visible" role="img" aria-label="Ilustração: corredora em plena corrida">
      <ellipse cx="110" cy="272" rx="60" ry="7" fill="rgba(0,0,0,.25)" />
      <g data-body>
        {/* lado de trás (mais escuro) */}
        <g transform="translate(118 78)">{arm("b", true)}</g>
        <g transform="translate(104 150)">{leg("b", true)}</g>
        {/* tronco */}
        <path d="M92 150 L100 74 Q112 64 128 72 L132 150 Z" fill={skin} {...paper} />
        <path d="M96 118 L100 80 Q113 70 128 78 L130 118 Z" fill="#E8338B" {...paper} />
        <path d="M90 140 h46 l4 22 h-54 z" fill="#E8338B" {...paper} />
        {/* cabeça + cabelo */}
        <g transform="translate(124 50)">
          <g data-pony transform="translate(0 0)">
            <path d="M-14 -10 C-40 -14 -52 4 -60 18 C-44 10 -34 8 -18 6 Z" fill="#141414" {...paper} />
          </g>
          <circle cx="0" cy="0" r="19" fill={skin} {...paper} />
          <path d="M-19 -2 C-18 -22 14 -26 19 -6 C8 -14 -6 -14 -19 -2 Z" fill="#141414" />
          <circle cx="10" cy="10" r="3.5" fill="none" stroke="#F5C518" strokeWidth="2.5" />
        </g>
        {/* número de peito */}
        <g transform="translate(103 96) rotate(-4)">
          <rect x="0" y="0" width="26" height="18" fill="#FFFFFF" stroke="#111" strokeWidth="1.5" />
          <text x="13" y="13.5" textAnchor="middle" fontSize="10" fontWeight="900" fontFamily="monospace" fill="#111">27</text>
        </g>
        {/* lado da frente */}
        <g transform="translate(116 150)">{leg("a", false)}</g>
        <g transform="translate(112 80)">{arm("a", false)}</g>
      </g>
    </svg>
  );
}
