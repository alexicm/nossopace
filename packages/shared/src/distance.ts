/**
 * Distâncias em MILÍMETROS inteiros (preserva 21.097,5 m sem ponto flutuante).
 *
 * Distinções preservadas no modelo (ver DATA_MODEL.md):
 *   - advertisedLabel: rótulo comercial ("21K", "Meia")
 *   - declaredDistanceMm: o que a fonte declara
 *   - measuredDistanceMm: aferição informada (ex.: GPX do organizador) — informativa
 *   - certifiedDistanceMm: somente com certificado de percurso (course_certifications)
 *
 * Esta função NÃO certifica nada: "21K" vira a distância-padrão da meia maratona apenas
 * como distância DECLARADA/CANÔNICA para agrupamento; a certificação é outra dimensão.
 */
export const STANDARD_DISTANCES_MM = {
  "5K": 5_000_000,
  "10K": 10_000_000,
  HALF_MARATHON: 21_097_500,
  MARATHON: 42_195_000,
} as const;

export type StandardDistanceKey = keyof typeof STANDARD_DISTANCES_MM;

export const STANDARD_DISTANCE_SLUG: Record<StandardDistanceKey, string> = {
  "5K": "5k",
  "10K": "10k",
  HALF_MARATHON: "meia-maratona",
  MARATHON: "maratona",
};

export interface ParsedDistance {
  /** Distância declarada em mm, quando o rótulo permite determinar. */
  declaredMm: number | null;
  /** Distância-padrão à qual o rótulo corresponde (para agrupamento), se houver. */
  standard: StandardDistanceKey | null;
  /** Indica rótulos de modalidade não pedestre (cadeirante, handbike, kids, revezamento...). */
  nonStandardModality: boolean;
}

const NON_RUNNING_MARKERS = /\b(acd|cadeirante|cad\b|handbike|hand ?cycle|kids|infantil|revezamento|relay|caminhada|walk|desafio|challenge|dupla|equipe)\b/i;

export function parseDistanceLabel(label: string | null | undefined): ParsedDistance {
  const raw = (label ?? "").trim();
  const lower = raw.toLowerCase();
  const nonStandardModality = NON_RUNNING_MARKERS.test(lower);

  let declaredMm: number | null = null;
  if (/\b(meia[- ]?maratona|half[- ]?marathon)\b/.test(lower)) declaredMm = STANDARD_DISTANCES_MM.HALF_MARATHON;
  else if (/\bmaratona\b|\bmarathon\b/.test(lower)) declaredMm = STANDARD_DISTANCES_MM.MARATHON;
  else {
    const m = /(\d+(?:[.,]\d+)?)\s*(k|km|quil[oô]metros?)\b/i.exec(raw) ?? /^(\d+(?:[.,]\d+)?)$/.exec(raw);
    if (m) {
      const km = Number(m[1]!.replace(",", "."));
      if (Number.isFinite(km) && km > 0 && km < 1000) declaredMm = Math.round(km * 1_000_000);
    } else {
      const meters = /(\d{3,6})\s*m\b/i.exec(raw);
      if (meters) declaredMm = Number(meters[1]) * 1000;
    }
  }

  return { declaredMm: snapToStandard(declaredMm), standard: standardOf(declaredMm), nonStandardModality };
}

/** "21K" / "21,1 km" / "42K" são rótulos comerciais das distâncias-padrão. */
function snapToStandard(mm: number | null): number | null {
  if (mm === null) return null;
  const std = standardOf(mm);
  return std ? STANDARD_DISTANCES_MM[std] : mm;
}

function standardOf(mm: number | null): StandardDistanceKey | null {
  if (mm === null) return null;
  const km = mm / 1_000_000;
  if (Math.abs(km - 5) < 0.001) return "5K";
  if (Math.abs(km - 10) < 0.001) return "10K";
  if (km >= 21 && km <= 21.1) return "HALF_MARATHON";
  if (km >= 42 && km <= 42.2) return "MARATHON";
  return null;
}

export function formatDistance(mm: number | null | undefined): string {
  if (!mm) return "—";
  const km = mm / 1_000_000;
  if (mm === STANDARD_DISTANCES_MM.MARATHON) return "Maratona (42,195 km)";
  if (mm === STANDARD_DISTANCES_MM.HALF_MARATHON) return "Meia maratona (21,0975 km)";
  return `${km.toLocaleString("pt-BR", { maximumFractionDigits: 4 })} km`;
}
