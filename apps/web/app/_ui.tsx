import { formatPace, formatRaceTime } from "@trb/shared";

export function Stat({ label, value, hint }: { label: string; value: React.ReactNode; hint?: string }) {
  return (
    <div className="rounded-xl border border-line bg-panel p-4">
      <div className="text-xs text-mute">{label}</div>
      <div className="num text-2xl mt-1">{value}</div>
      {hint && <div className="text-[11px] text-mute mt-1">{hint}</div>}
    </div>
  );
}

export function Time({ ms, basis }: { ms: number | null | undefined; basis?: string }) {
  return (
    <span className="num">
      {formatRaceTime(ms == null ? null : Number(ms))}
      {basis === "reported" && (
        <abbr title="Tempo publicado pela fonte sem declarar se é bruto ou líquido" className="ml-1 text-[10px] text-warn no-underline align-super">
          pub
        </abbr>
      )}
    </span>
  );
}

export function Pace({ s }: { s: number | null | undefined }) {
  return <span className="num text-mute">{formatPace(s == null ? null : Number(s))}</span>;
}

const BADGE: Record<string, string> = {
  CERTIFIED: "text-ok border-ok/40",
  VALIDATED: "text-ok border-ok/40",
  COMPLETED: "text-ok border-ok/40",
  ALLOWED: "text-ok border-ok/40",
  LICENSED: "text-ok border-ok/40",
  UNKNOWN: "text-mute border-line",
  PENDING: "text-mute border-line",
  UNREVIEWED: "text-mute border-line",
  RUNNING: "text-sky border-sky/40",
  UNDER_REVIEW: "text-warn border-warn/40",
  CONFLICTED: "text-warn border-warn/40",
  WARNING: "text-warn border-warn/40",
  MANUAL_UPLOAD_ONLY: "text-warn border-warn/40",
  PAUSED: "text-warn border-warn/40",
  NOT_CERTIFIED: "text-warn border-warn/40",
  BLOCKED: "text-bad border-bad/40",
  FAILED: "text-bad border-bad/40",
  ERROR: "text-bad border-bad/40",
  BLOCKER: "text-bad border-bad/40",
  REJECTED: "text-bad border-bad/40",
};
export function Badge({ v }: { v: string }) {
  return <span className={`inline-block text-[10px] px-1.5 py-0.5 rounded border uppercase tracking-wide ${BADGE[v] ?? "text-mute border-line"}`}>{v}</span>;
}

export function Empty({ children }: { children: React.ReactNode }) {
  return <div className="rounded-xl border border-dashed border-line p-8 text-center text-mute text-sm">{children}</div>;
}

export const fmtInt = (n: unknown) => Number(n ?? 0).toLocaleString("pt-BR");
export const fmtDate = (d: unknown) => (d ? new Date(String(d).slice(0, 10) + "T12:00:00").toLocaleDateString("pt-BR") : "—");
