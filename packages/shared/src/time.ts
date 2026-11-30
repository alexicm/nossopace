/**
 * Conversão de tempos de prova para milissegundos inteiros, preservando a precisão original.
 *
 * Formatos aceitos:
 *   "02:59:43"      -> 10_783_000 (precisão 1000 ms)
 *   "2:59:43.25"    -> 10_783_250 (precisão 10 ms)
 *   "2:59:43,2"     -> 10_783_200 (precisão 100 ms)
 *   "59:43"         -> mm:ss (2 partes são sempre minutos:segundos)
 *   "1h05m10s"      -> 3_910_000
 *   "1:02:03:04"    -> d:hh:mm:ss (ultramaratonas)
 * Retorna null para vazio, traços e textos de status (DNF, DNS...).
 */
export interface ParsedTime {
  ms: number;
  /** Menor unidade presente no texto original, em ms (1000, 100, 10 ou 1). */
  precisionMs: number;
}

const STATUS_LIKE = /^(dnf|dns|dsq|dq|nc|n\/c|abandon|desc|---?|-|—|null|n\/a)$/i;

export function parseRaceTime(input: unknown): ParsedTime | null {
  if (input === null || input === undefined) return null;
  if (typeof input === "number") {
    if (!Number.isFinite(input) || input <= 0) return null;
    return { ms: Math.round(input), precisionMs: 1 };
  }
  const raw = String(input).trim();
  if (raw === "" || STATUS_LIKE.test(raw)) return null;

  const hms = /^(?:(\d+)h)?\s*(?:(\d+)m(?:in)?)?\s*(?:(\d+(?:[.,]\d+)?)s)?$/i.exec(raw);
  if (hms && (hms[1] || hms[2] || hms[3]) && /[hms]/i.test(raw)) {
    const h = Number(hms[1] ?? 0);
    const m = Number(hms[2] ?? 0);
    const { ms: sMs, precisionMs } = secondsPart(hms[3] ?? "0");
    return { ms: h * 3_600_000 + m * 60_000 + sMs, precisionMs };
  }

  if (!/^\d{1,3}(:\d{1,2}){1,3}([.,]\d{1,3})?$/.test(raw)) return null;
  const [main, frac] = raw.split(/[.,]/);
  const parts = main!.split(":").map(Number);
  if (parts.some((p) => !Number.isFinite(p))) return null;
  // Minutos e segundos devem ser < 60 (exceto o primeiro componente).
  for (let i = 1; i < parts.length; i++) if (parts[i]! >= 60 && !(parts.length === 4 && i === 1 && parts[i]! < 24)) return null;

  let totalSeconds = 0;
  if (parts.length === 2) totalSeconds = parts[0]! * 60 + parts[1]!;
  else if (parts.length === 3) totalSeconds = parts[0]! * 3600 + parts[1]! * 60 + parts[2]!;
  else totalSeconds = parts[0]! * 86400 + parts[1]! * 3600 + parts[2]! * 60 + parts[3]!;

  const fracInfo = frac ? secondsPart(`0.${frac}`) : { ms: 0, precisionMs: 1000 };
  const ms = totalSeconds * 1000 + fracInfo.ms;
  return ms > 0 ? { ms, precisionMs: fracInfo.precisionMs } : null;
}

function secondsPart(s: string): ParsedTime {
  const norm = s.replace(",", ".");
  const [, dec = ""] = norm.split(".");
  const precisionMs = dec.length === 0 ? 1000 : dec.length === 1 ? 100 : dec.length === 2 ? 10 : 1;
  return { ms: Math.round(Number(norm) * 1000), precisionMs };
}

export function formatRaceTime(ms: number | null | undefined, withFraction = false): string {
  if (ms === null || ms === undefined) return "—";
  const totalSec = Math.floor(ms / 1000);
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  const base = `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  if (!withFraction || ms % 1000 === 0) return base;
  return `${base}.${String(ms % 1000).padStart(3, "0").replace(/0+$/, "")}`;
}

/** Pace em segundos por km (inteiro arredondado para baixo), a partir de mm de distância. */
export function paceSecondsPerKm(timeMs: number, distanceMm: number): number | null {
  if (!timeMs || !distanceMm) return null;
  return Math.floor(timeMs / 1000 / (distanceMm / 1_000_000));
}

export function formatPace(secPerKm: number | null | undefined): string {
  if (!secPerKm) return "—";
  return `${Math.floor(secPerKm / 60)}:${String(secPerKm % 60).padStart(2, "0")}/km`;
}
