import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import { BRAZIL_UFS, BRAZIL_VIEWBOX } from "@/features/territory/brazil-map";

/**
 * Peças do painel (visual profissional e sóbrio): superfícies brancas, bordas finas, cantos suaves,
 * cor SÓ para situação (verde ok · âmbar esperando · vermelho problema), em tons claros.
 */

export function PageTitle({ icon: Icon, title, lead, children }: { icon: LucideIcon; title: string; lead?: string; children?: React.ReactNode }) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-4 border-b border-black/10 pb-5">
      <div className="flex items-center gap-3">
        <span aria-hidden className="grid size-10 shrink-0 place-items-center rounded-lg border border-black/10 bg-white text-black/80"><Icon size={20} strokeWidth={1.8} /></span>
        <div>
          <h1 className="text-[clamp(1.5rem,2.6vw,2rem)] font-bold leading-tight tracking-[-0.02em]">{title.replace(/\.$/, "")}</h1>
          {lead && <p className="mt-0.5 text-sm text-black/60">{lead}</p>}
        </div>
      </div>
      {children}
    </header>
  );
}

export function StatCard({ label, value, hint, tone = "plain", href }: { label: string; value: string | number; hint?: string; tone?: "plain" | "ok" | "wait" | "bad" | "dark"; href?: string }) {
  const dot = { plain: null, dark: null, ok: "bg-emerald-500", wait: "bg-amber-500", bad: "bg-red-500" }[tone];
  const body = (
    <>
      <p className="flex items-center gap-2 text-xs font-medium text-black/60">{dot && <span aria-hidden className={`size-1.5 rounded-full ${dot}`} />}{label}</p>
      <p className="mt-2 text-[1.9rem] font-semibold leading-none tracking-[-0.02em] tabular-nums">{typeof value === "number" ? value.toLocaleString("pt-BR") : value}</p>
      {hint && <p className="mt-2 text-xs text-black/60">{hint}</p>}
    </>
  );
  const cls = "block rounded-xl border border-black/10 bg-white p-4";
  return href ? <Link href={href} className={`${cls} transition-colors hover:border-black/25`}>{body}</Link> : <div className={cls}>{body}</div>;
}

export type Tone = "ok" | "wait" | "bad" | "info" | "mute";
export function StatusTag({ tone, children }: { tone: Tone; children: React.ReactNode }) {
  const t = {
    ok: "bg-emerald-50 text-emerald-800 ring-emerald-600/20",
    wait: "bg-amber-50 text-amber-800 ring-amber-600/25",
    bad: "bg-red-50 text-red-700 ring-red-600/20",
    info: "bg-sky-50 text-sky-800 ring-sky-600/20",
    mute: "bg-black/[0.04] text-black/65 ring-black/10",
  }[tone];
  return <span className={`inline-flex items-center gap-1 whitespace-nowrap rounded-md px-2 py-0.5 text-[11px] font-medium ring-1 ring-inset ${t}`}>{children}</span>;
}

export function Panel({ title, action, children, className = "" }: { title: string; action?: React.ReactNode; children: React.ReactNode; className?: string }) {
  return (
    <section className={`rounded-xl border border-black/10 bg-white p-5 ${className}`}>
      <div className="mb-4 flex items-baseline justify-between gap-3"><h2 className="text-[15px] font-semibold">{title.replace(/\.$/, "")}</h2>{action}</div>
      {children}
    </section>
  );
}

export function Empty({ children }: { children: React.ReactNode }) {
  return <p className="rounded-xl border border-dashed border-black/15 bg-white p-8 text-center text-sm text-black/60">{children}</p>;
}

/** Barras horizontais (lista com valor), boas para leitura rápida no celular. */
export function BarList({ items, max }: { items: { label: string; value: number; hint?: string }[]; max?: number }) {
  const m = max ?? Math.max(1, ...items.map((i) => i.value));
  return (
    <ul className="space-y-2.5">
      {items.map((i) => (
        <li key={i.label}>
          <div className="flex justify-between gap-3 text-sm"><span className="text-black/80">{i.label}</span><span className="tabular-nums text-black/60">{i.value.toLocaleString("pt-BR")}{i.hint ? ` · ${i.hint}` : ""}</span></div>
          <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-black/[0.06]"><div className="h-full origin-left rounded-full bg-black/70" style={{ transform: `scaleX(${i.value / m})` }} /></div>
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
        {[10, 20, 30].map((y) => <line key={y} x1="0" x2="100" y1={y} y2={y} stroke="rgba(0,0,0,.06)" strokeWidth="0.2" />)}
        {days.map((x, i) => {
          const h = (x.n / max) * 38;
          return <rect key={x.d} x={i * w + w * 0.18} y={40 - h} width={w * 0.64} height={Math.max(h, x.n ? 0.6 : 0.2)} rx="0.4" fill={i === days.length - 1 ? "#111" : "rgba(17,17,17,.28)"}><title>{`${new Date(x.d + "T12:00").toLocaleDateString("pt-BR")}: ${x.n}`}</title></rect>;
        })}
      </svg>
      <figcaption className="mt-2 flex justify-between text-[11px] text-black/60">
        <span>{days[0] ? new Date(days[0].d + "T12:00").toLocaleDateString("pt-BR") : ""}</span>
        <span>{days.at(-1) ? new Date(days.at(-1)!.d + "T12:00").toLocaleDateString("pt-BR") : ""}</span>
      </figcaption>
    </figure>
  );
}

/** Mapa do Brasil com intensidade por estado (malha IBGE). Usado quando o Google Maps não está disponível. */
export function UfHeatMap({ counts }: { counts: Record<string, number> }) {
  const max = Math.max(1, ...Object.values(counts));
  return (
    <svg viewBox={BRAZIL_VIEWBOX} className="h-auto w-full max-w-md" role="img" aria-label="Mapa do Brasil: carteirinhas por estado">
      {BRAZIL_UFS.map((u) => {
        const n = counts[u.uf] ?? 0;
        const a = n ? 0.15 + 0.75 * (n / max) : 0;
        return (
          <path key={u.uf} d={u.path} fill={n ? `rgba(17,17,17,${a.toFixed(2)})` : "#F0EEEA"} stroke="#fff" strokeWidth="2">
            <title>{`${u.nome}: ${n}`}</title>
          </path>
        );
      })}
    </svg>
  );
}

/** Aviso de "só leitura" (papel sem permissão ou painel de exemplo). */
export function ReadOnly({ children }: { children: React.ReactNode }) {
  return <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900">{children}</p>;
}

export const fmtDate = (v: string | null | undefined) => (v ? new Date(v).toLocaleDateString("pt-BR") : "—");
export const fmtDateTime = (v: string | null | undefined) => (v ? new Date(v).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" }) : "—");
