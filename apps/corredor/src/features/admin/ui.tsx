import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import { BRAZIL_UFS, BRAZIL_VIEWBOX } from "@/features/territory/brazil-map";

/** Peças do painel: sóbrias, legíveis, cor + palavra (verde ok · amarelo esperando · rosa problema). */

export function PageTitle({ icon: Icon, title, lead, children }: { icon: LucideIcon; title: string; lead?: string; children?: React.ReactNode }) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-4 border-b-2 border-black pb-5">
      <div className="flex items-center gap-4">
        <span aria-hidden className="grid h-14 w-14 shrink-0 place-items-center rounded-full bg-black text-acid"><Icon size={28} strokeWidth={2} /></span>
        <div>
          <h1 className="text-[clamp(1.8rem,4vw,2.8rem)] font-black italic leading-none tracking-[-0.03em]">{title}</h1>
          {lead && <p className="mt-1 text-sm text-black/75">{lead}</p>}
        </div>
      </div>
      {children}
    </header>
  );
}

export function StatCard({ label, value, hint, tone = "plain", href }: { label: string; value: string | number; hint?: string; tone?: "plain" | "ok" | "wait" | "bad" | "dark"; href?: string }) {
  const t = { plain: "bg-white", ok: "bg-acid", wait: "bg-sun", bad: "bg-pink", dark: "bg-black text-white" }[tone];
  const body = (
    <>
      <p className="font-mono text-[11px] uppercase tracking-wider">{label}</p>
      <p className="t-num mt-1 text-4xl font-black italic leading-none">{typeof value === "number" ? value.toLocaleString("pt-BR") : value}</p>
      {hint && <p className="mt-2 text-xs opacity-80">{hint}</p>}
    </>
  );
  const cls = `block border-2 border-black p-4 ${t}`;
  return href ? <Link href={href} className={`${cls} transition-transform hover:-translate-y-0.5 hover:shadow-[4px_4px_0_#000]`}>{body}</Link> : <div className={cls}>{body}</div>;
}

export type Tone = "ok" | "wait" | "bad" | "info" | "mute";
export function StatusTag({ tone, children }: { tone: Tone; children: React.ReactNode }) {
  const t = { ok: "bg-acid text-black", wait: "bg-sun text-black", bad: "bg-pink text-black", info: "bg-cobalt text-white", mute: "bg-black/10 text-black" }[tone];
  return <span className={`inline-flex items-center gap-1 whitespace-nowrap px-2 py-0.5 font-mono text-[11px] font-bold uppercase ${t}`}>{children}</span>;
}

export function Panel({ title, action, children, className = "" }: { title: string; action?: React.ReactNode; children: React.ReactNode; className?: string }) {
  return (
    <section className={`border-2 border-black bg-white p-5 ${className}`}>
      <div className="mb-4 flex items-baseline justify-between gap-3"><h2 className="text-xl font-black italic">{title}</h2>{action}</div>
      {children}
    </section>
  );
}

export function Empty({ children }: { children: React.ReactNode }) {
  return <p className="border border-dashed border-black/30 p-6 text-center text-black/70">{children}</p>;
}

/** Barras horizontais (lista com valor), boas para leitura rápida no celular. */
export function BarList({ items, max }: { items: { label: string; value: number; hint?: string }[]; max?: number }) {
  const m = max ?? Math.max(1, ...items.map((i) => i.value));
  return (
    <ul className="space-y-2">
      {items.map((i) => (
        <li key={i.label}>
          <div className="flex justify-between gap-3 text-sm"><span className="font-bold">{i.label}</span><span className="t-num font-mono">{i.value.toLocaleString("pt-BR")}{i.hint ? ` · ${i.hint}` : ""}</span></div>
          <div className="mt-1 h-3 bg-black/10"><div className="h-full origin-left bg-black" style={{ transform: `scaleX(${i.value / m})` }} /></div>
        </li>
      ))}
    </ul>
  );
}

/** Colunas por dia (SVG puro). */
export function DailyBars({ days, label }: { days: { d: string; n: number }[]; label: string }) {
  const max = Math.max(1, ...days.map((x) => x.n));
  const w = 100 / Math.max(1, days.length);
  const total = days.reduce((a, b) => a + b.n, 0);
  return (
    <figure>
      <svg viewBox="0 0 100 40" preserveAspectRatio="none" className="h-40 w-full" role="img" aria-label={`${label}: ${total} no período`}>
        {days.map((x, i) => {
          const h = (x.n / max) * 38;
          return <rect key={x.d} x={i * w + w * 0.15} y={40 - h} width={w * 0.7} height={Math.max(h, x.n ? 0.6 : 0.2)} fill={i === days.length - 1 ? "#B8F705" : "#111"}><title>{`${new Date(x.d + "T12:00").toLocaleDateString("pt-BR")}: ${x.n}`}</title></rect>;
        })}
      </svg>
      <figcaption className="mt-2 flex justify-between font-mono text-[11px] text-black/70">
        <span>{days[0] ? new Date(days[0].d + "T12:00").toLocaleDateString("pt-BR") : ""}</span>
        <span>{days.at(-1) ? new Date(days.at(-1)!.d + "T12:00").toLocaleDateString("pt-BR") : ""}</span>
      </figcaption>
    </figure>
  );
}

/** Mapa do Brasil com intensidade por estado (mesma malha IBGE do site). */
export function UfHeatMap({ counts }: { counts: Record<string, number> }) {
  const max = Math.max(1, ...Object.values(counts));
  return (
    <svg viewBox={BRAZIL_VIEWBOX} className="h-auto w-full max-w-md" role="img" aria-label="Mapa do Brasil: carteirinhas por estado">
      {BRAZIL_UFS.map((u) => {
        const n = counts[u.uf] ?? 0;
        const a = n ? 0.18 + 0.82 * (n / max) : 0;
        return (
          <path key={u.uf} d={u.path} fill={n ? `rgba(17,17,17,${a.toFixed(2)})` : "#ECE6DA"} stroke="#fff" strokeWidth="2">
            <title>{`${u.nome}: ${n}`}</title>
          </path>
        );
      })}
    </svg>
  );
}

export const fmtDate = (v: string | null | undefined) => (v ? new Date(v).toLocaleDateString("pt-BR") : "—");
export const fmtDateTime = (v: string | null | undefined) => (v ? new Date(v).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" }) : "—");
