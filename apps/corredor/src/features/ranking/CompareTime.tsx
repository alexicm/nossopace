"use client";
import { useState, useTransition } from "react";
import { formatRaceTime } from "@trb/shared";
import { compareAction } from "./actions";

type R = Awaited<ReturnType<typeof compareAction>>;

/** Compare seu tempo: cálculo determinístico no servidor, na mesma população do ranking. */
export function CompareTime({ defaults, ages }: { defaults: { d: string; s: string }; ages: string[] }) {
  const [v, setV] = useState({ d: defaults.d, s: defaults.s, age: "", h: "", m: "", sec: "" });
  const [r, setR] = useState<R | null>(null);
  const [pending, start] = useTransition();
  const box = "mt-1 h-14 w-full border-b-2 border-black bg-transparent text-2xl font-black outline-none focus:border-pink";
  return (
    <div>
      <form onSubmit={(e) => { e.preventDefault(); start(async () => setR(await compareAction(v))); }} className="grid grid-cols-2 gap-4 md:grid-cols-[1fr_1fr_1fr_auto_auto_auto_auto] md:items-end">
        <label><span className="t-label">distância</span><select value={v.d} onChange={(e) => setV({ ...v, d: e.target.value })} className={box}>{[["5k", "5 km"], ["10k", "10 km"], ["21k", "21 km (meia)"], ["42k", "42 km (maratona)"]].map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label>
        <label><span className="t-label">sexo</span><select value={v.s} onChange={(e) => setV({ ...v, s: e.target.value })} className={box}><option value="F">feminino</option><option value="M">masculino</option></select></label>
        <label className="col-span-2 md:col-span-1"><span className="t-label">idade</span><select value={v.age} onChange={(e) => setV({ ...v, age: e.target.value })} className={box}><option value="">todas</option>{ages.map((a) => <option key={a} value={a}>{a}</option>)}</select></label>
        {(["h", "m", "sec"] as const).map((k, i) => (
          <label key={k}><span className="t-label">{["horas", "min", "seg"][i]}</span><input inputMode="numeric" maxLength={2} placeholder="00" value={v[k]} onChange={(e) => setV({ ...v, [k]: e.target.value.replace(/\D/g, "") })} className={`${box} t-num w-full md:w-20`} /></label>
        ))}
        <button disabled={pending} className="col-span-2 h-14 bg-black px-6 font-black text-white md:col-span-1">{pending ? "…" : "ver meu lugar →"}</button>
      </form>
      <div aria-live="polite" className="mt-8">
        {r && !r.ok && <p className="text-pink">{r.error}</p>}
        {r && r.ok && (r.population === 0 ? <p className="font-serif text-lg">Ainda não há tempos suficientes para comparar.</p> : (
          <div className="grid gap-6 md:grid-cols-[auto_1fr] md:items-center">
            <p className="t-num text-[clamp(4rem,10vw,8rem)] font-black italic leading-none">{r.percentile}<span className="text-[0.4em]">%</span></p>
            <div>
              <p className="text-2xl font-black italic">com {formatRaceTime(r.timeMs)}, você chega na frente de {r.percentile} em cada 100 corredores.</p>
              <p className="mt-2 font-serif text-lg">Você ficaria em <strong>{r.position}º</strong> de {r.population.toLocaleString("pt-BR")}. {r.faster} foram mais rápidos, {r.equal} fizeram o mesmo tempo e {r.slower} chegaram depois. Tempo do meio: {formatRaceTime(r.median)}.</p>
              <p className="mt-2 font-mono text-xs uppercase text-black/70">comparação com quem está no ranking hoje, não com o brasil inteiro</p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
