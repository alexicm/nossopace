"use client";
import { useRef, useState } from "react";
import { gsap, useGSAP } from "@/lib/motion/gsap";
import { MQ } from "@/lib/motion/breakpoints";
import { BRAZIL_UFS, BRAZIL_VIEWBOX, REGIONS } from "@/features/territory/brazil-map";
import { territoryMessage, type Territory as T } from "@/lib/territory";
import { TextReveal } from "@/components/motion/TextReveal";
import { ButtonLink } from "@/components/ui/Button";

const REGION_TONE: Record<string, string> = { Norte: "#0A9A4A", Nordeste: "#13A855", "Centro-Oeste": "#0B8E44", Sudeste: "#1BB25E", Sul: "#0F9F4D" };

/**
 * 04 · Brasil em movimento. Mapa vetorial (malha IBGE) + consulta de CEP (ViaCEP via servidor).
 * O CEP fica só na sessão do navegador para pré-preencher o cadastro; nunca é exibido no mapa.
 */
export function Territory() {
  const root = useRef<HTMLElement>(null);
  const [cep, setCep] = useState("");
  const [state, setState] = useState<{ status: "idle" | "loading" | "ok" | "error"; t?: Omit<T, "cepPrefix">; msg?: string }>({ status: "idle" });
  const [region, setRegion] = useState<string | null>(null);
  const { contextSafe } = useGSAP(() => {
    const mm = gsap.matchMedia();
    mm.add(MQ.motionOk, () => {
      gsap.from(root.current!.querySelectorAll("[data-uf]"), { autoAlpha: 0, scale: 0.96, transformOrigin: "50% 50%", stagger: { each: 0.02, from: "random" }, duration: 0.5, scrollTrigger: { trigger: root.current!, start: "top 65%", once: true } });
    });
    return () => mm.revert();
  }, { scope: root });

  const connect = contextSafe((uf: string) => {
    const shape = BRAZIL_UFS.find((u) => u.uf === uf);
    if (!shape) return;
    const path = root.current!.querySelector<SVGPathElement>("[data-connect]")!;
    // Race Line: da borda leste do mapa até o centro da UF.
    path.setAttribute("d", `M 1000 ${shape.cy - 120} C 860 ${shape.cy - 220}, ${shape.cx + 160} ${shape.cy + 120}, ${shape.cx} ${shape.cy}`);
    gsap.fromTo(path, { drawSVG: "0%" }, { drawSVG: "100%", duration: 1.1, ease: "race" });
    gsap.fromTo(root.current!.querySelector("[data-pin]"), { attr: { cx: shape.cx, cy: shape.cy, r: 0 } }, { attr: { r: 9 }, duration: 0.5, delay: 0.9, ease: "back.out(3)" });
    gsap.fromTo(root.current!.querySelector("[data-result]"), { autoAlpha: 0, y: 16 }, { autoAlpha: 1, y: 0, duration: 0.6, delay: 0.4 });
  });

  async function lookup(e: React.FormEvent) {
    e.preventDefault();
    const digits = cep.replace(/\D/g, "");
    if (digits.length !== 8) return setState({ status: "error", msg: "Digite os 8 números do CEP." });
    setState({ status: "loading" });
    void fetch("/api/analytics", { method: "POST", body: JSON.stringify({ name: "cep_lookup_started" }) });
    try {
      const res = await fetch(`/api/cep/${digits}`);
      if (!res.ok) {
        const err = ((await res.json().catch(() => ({}))) as { error?: string }).error;
        return setState({ status: "error", msg: err === "UNAVAILABLE" ? "O serviço de CEP não respondeu. Tente de novo em instantes." : "Não encontramos esse CEP. Confira os números." });
      }
      const t = (await res.json()) as Omit<T, "cepPrefix">;
      sessionStorage.setItem("rz_cep", digits); // reaproveitado no cadastro; apagado ao concluir
      setState({ status: "ok", t, msg: territoryMessage(t, digits.charCodeAt(7)) });
      setRegion(t.region);
      connect(t.uf);
    } catch {
      setState({ status: "error", msg: "Sem conexão. Tente novamente." });
    }
  }

  const sel = state.t?.uf;
  return (
    <section ref={root} aria-labelledby="territory-title" className="grain grain-light relative overflow-hidden bg-paper py-24 lg:py-36">
      <div className="grid-ed gap-y-10">
        <div className="col-span-full lg:col-span-5">
          <p className="t-label mb-6 flex items-center gap-3"><span className="t-num">03</span><span className="h-px w-10 bg-black" />brasil em movimento</p>
          <TextReveal as="h2" className="t-display"><span id="territory-title">todo cep tem talento.</span></TextReveal>
          <p className="t-lead mt-6 max-w-md">De onde você corre? Digite seu CEP e veja seu lugar no mapa do movimento.</p>
          <form onSubmit={lookup} className="mt-8 flex max-w-md border-b-2 border-black" aria-describedby="cep-help">
            <label htmlFor="cep" className="sr-only">CEP</label>
            <input id="cep" inputMode="numeric" autoComplete="postal-code" maxLength={9} value={cep}
              onChange={(e) => setCep(e.target.value.replace(/\D/g, "").replace(/^(\d{5})(\d)/, "$1-$2").slice(0, 9))}
              placeholder="00000-000" className="t-num h-16 min-w-0 flex-1 bg-transparent text-3xl font-black italic outline-none placeholder:text-black/20" />
            <button className="px-4 text-sm font-bold" disabled={state.status === "loading"}>{state.status === "loading" ? "buscando…" : "localizar →"}</button>
          </form>
          <p id="cep-help" className="mt-3 text-xs text-mute">Usamos só cidade, estado e região. Não guardamos endereço e o seu CEP nunca aparece no mapa.</p>
          <div aria-live="polite" className="mt-8 min-h-40">
            {state.status === "error" && <p className="text-sm font-medium text-pink">{state.msg}</p>}
            {state.status === "ok" && state.t && (
              <div data-result>
                <p className="t-h2">{state.msg}</p>
                <dl className="mt-6 grid grid-cols-2 gap-x-6 gap-y-3 border-t border-black pt-4 text-sm">
                  <div><dt className="t-label text-mute">cidade</dt><dd className="font-bold">{state.t.city}</dd></div>
                  <div><dt className="t-label text-mute">estado</dt><dd className="font-bold">{state.t.ufName} · {state.t.uf}</dd></div>
                  <div><dt className="t-label text-mute">região</dt><dd className="font-bold">{state.t.region}</dd></div>
                  <div><dt className="t-label text-mute">código IBGE</dt><dd className="t-num font-bold">{state.t.ibge ?? "—"}</dd></div>
                </dl>
                <div className="mt-6"><ButtonLink href="/cadastro?origem=mapa">Começar meu cadastro daqui</ButtonLink></div>
              </div>
            )}
          </div>
        </div>

        <div className="col-span-full lg:col-span-7">
          <div className="mb-4 flex flex-wrap gap-2" role="group" aria-label="Destacar região">
            {REGIONS.map((r) => (
              <button key={r} type="button" onClick={() => setRegion((x) => (x === r ? null : r))} aria-pressed={region === r}
                className={`t-label border px-3 py-1.5 transition-colors ${region === r ? "border-black bg-black text-white" : "border-black/30 hover:border-black"}`}>{r}</button>
            ))}
          </div>
          <svg viewBox={BRAZIL_VIEWBOX} className="paper-cut h-auto w-full overflow-visible" role="img" aria-label={`Mapa do Brasil por estados${sel ? `, destaque em ${state.t?.ufName}` : ""}`}>
            {BRAZIL_UFS.map((u) => {
              const on = u.uf === sel;
              const inRegion = region === u.regiao;
              return (
                <path key={u.uf} data-uf={u.uf} d={u.path} fill={on ? "#FFC629" : inRegion ? "#1D3FD8" : REGION_TONE[u.regiao]} stroke="#F4EEE2" strokeWidth={2}
                  className="transition-[fill] duration-500"><title>{`${u.nome} · ${u.regiao}`}</title></path>
              );
            })}
            {BRAZIL_UFS.map((u) => (
              <text key={`t-${u.uf}`} x={u.cx} y={u.cy} textAnchor="middle" dominantBaseline="middle" fontSize={u.uf === "DF" ? 0 : 15} fontWeight={700}
                fill={u.uf === sel ? "#000" : "#F4EEE2"} className="pointer-events-none select-none" aria-hidden>{u.uf}</text>
            ))}
            <path data-connect d="" stroke="#FF025A" strokeWidth={4} strokeDasharray="14 8" fill="none" vectorEffect="non-scaling-stroke" />
            <circle data-pin r={0} fill="#FF025A" />
          </svg>
          <p className="mt-3 text-xs text-mute">Malha territorial: IBGE. Indicadores de corredores por região aparecerão quando houver dados reais e agregados suficientes.</p>
        </div>
      </div>
    </section>
  );
}
