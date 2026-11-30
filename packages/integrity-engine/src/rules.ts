import {
  STANDARD_DISTANCES_MM,
  type NormalizedRaceResult,
  type ValidationStatus,
} from "@trb/shared";

export type Severity = "INFO" | "WARNING" | "ERROR" | "BLOCKER";

export interface QualityIssue {
  ruleCode: string;
  severity: Severity;
  message: string;
  /** Índice do registro no lote (quando o problema é de um registro). */
  index?: number;
  details?: Record<string, unknown>;
}

/**
 * Melhores marcas mundiais PEDESTRES aproximadas (arredondadas para baixo, com folga),
 * usadas só como limite físico de plausibilidade. Tempos abaixo disso são BLOQUEADOS
 * para revisão: quase sempre cadeirante classificado como corredor ou distância errada.
 */
const WORLD_BEST_FLOOR_MS: Record<number, number> = {
  [STANDARD_DISTANCES_MM["5K"]]: 12 * 60_000 + 30_000, // 12:35 WR -> 12:30
  [STANDARD_DISTANCES_MM["10K"]]: 26 * 60_000, // 26:11 -> 26:00
  [STANDARD_DISTANCES_MM.HALF_MARATHON]: 57 * 60_000, // 57:30 -> 57:00
  [STANDARD_DISTANCES_MM.MARATHON]: 2 * 3_600_000 - 60_000, // 2:00:35 -> 1:59:00
};

/** Pace mínimo físico genérico para distâncias não padronizadas: 2:20/km. */
const MIN_PACE_S_PER_KM = 140;
/** Pace máximo plausível para concluinte (caminhada muito lenta): 20:00/km. */
const MAX_PACE_S_PER_KM = 1200;

export function primaryTime(r: Pick<NormalizedRaceResult, "officialTimeMs" | "netTimeMs" | "grossTimeMs" | "reportedTimeMs">): number | null {
  return r.officialTimeMs ?? r.netTimeMs ?? r.grossTimeMs ?? r.reportedTimeMs ?? null;
}

/** Regras por registro (independentes do lote). */
export function validateRecord(r: NormalizedRaceResult, index?: number): QualityIssue[] {
  const issues: QualityIssue[] = [];
  const push = (ruleCode: string, severity: Severity, message: string, details?: Record<string, unknown>) =>
    issues.push({ ruleCode, severity, message, index, details });

  if (!r.originalAthleteName?.trim() || !r.distanceKey) push("REQUIRED_FIELD_MISSING", "ERROR", "Nome ou distância ausente.");

  const t = primaryTime(r);
  if (r.finishStatus === "FINISHED" && t === null) push("TIME_MISSING", "WARNING", "Concluinte sem tempo.");
  if (r.finishStatus === "DSQ") push("DISQUALIFIED", "INFO", "Desclassificado na fonte.");

  if (r.netTimeMs && r.grossTimeMs && r.netTimeMs > r.grossTimeMs + 1000) {
    push("NET_GREATER_THAN_GROSS", "ERROR", "Tempo líquido maior que o bruto.", { net: r.netTimeMs, gross: r.grossTimeMs });
  }

  if (t !== null && r.declaredDistanceMm) {
    const floor = WORLD_BEST_FLOOR_MS[r.declaredDistanceMm];
    const paceS = t / 1000 / (r.declaredDistanceMm / 1_000_000);
    if (r.sportClass === "OPEN" || r.sportClass === "UNKNOWN") {
      if (floor !== undefined && t < floor) {
        push("TIME_FASTER_THAN_WORLD_BEST", "BLOCKER", "Tempo mais rápido que a melhor marca mundial pedestre.", { timeMs: t, floorMs: floor });
      } else if (floor === undefined && paceS < MIN_PACE_S_PER_KM) {
        push("TIME_INVALID", "ERROR", "Pace fisicamente implausível para corrida a pé.", { paceS });
      }
    }
    if (paceS > MAX_PACE_S_PER_KM) push("TIME_INVALID", "ERROR", "Pace mais lento que 20:00/km.", { paceS });

    if (r.paceSecondsPerKm && Math.abs(r.paceSecondsPerKm - paceS) > 5) {
      push("PACE_MISMATCH", "WARNING", "Pace declarado incompatível com tempo e distância.", { declared: r.paceSecondsPerKm, computed: Math.round(paceS) });
    }
  }

  if (r.sportClass === "UNKNOWN") push("CATEGORY_UNRECOGNIZED", "WARNING", `Categoria "${r.originalCategory ?? ""}" não reconhecida.`);
  if (r.sportClass !== "OPEN" && r.sportClass !== "UNKNOWN") push("NON_RUNNING_MODALITY", "INFO", `Classe ${r.sportClass}.`);
  if (r.competitiveSex === "UNKNOWN" && r.originalCategory) push("SEX_CATEGORY_CONFLICT", "ERROR", "Sexo não determinável ou em conflito com a categoria.");
  if (r.courseVerificationStatus !== "CERTIFIED") push("COURSE_NOT_CERTIFIED", "INFO", "Percurso sem certificação registrada.");
  if (!r.athleteId) push("IDENTITY_UNRESOLVED", "INFO", "Sem Athlete ID.");

  return issues;
}

/** Regras de lote: duplicidades, consistência de classificação e outliers (só sinalizam). */
export function validateBatch(records: NormalizedRaceResult[]): QualityIssue[] {
  const issues: QualityIssue[] = [];

  // Duplicidade de número de peito por distância.
  const bibs = new Map<string, number>();
  records.forEach((r, i) => {
    if (!r.bibNumber) return;
    const k = `${r.distanceKey}|${r.bibNumber}`;
    const prev = bibs.get(k);
    if (prev !== undefined) {
      const same = records[prev]!.contentHash === r.contentHash;
      issues.push({
        ruleCode: same ? "DUPLICATE_RECORD" : "DUPLICATE_BIB",
        severity: same ? "WARNING" : "ERROR",
        message: same ? "Registro idêntico repetido na fonte." : `Peito ${r.bibNumber} repetido com dados diferentes.`,
        index: i,
        details: { firstIndex: prev },
      });
    } else bibs.set(k, i);
  });

  // Classificação geral deve acompanhar a ordem do tempo (por distância).
  const byDistance = groupBy(records.map((r, i) => ({ r, i })), (x) => x.r.distanceKey);
  for (const [, group] of byDistance) {
    const ranked = group.filter((x) => x.r.overallRank && primaryTime(x.r) !== null).sort((a, b) => a.r.overallRank! - b.r.overallRank!);
    let inversions = 0;
    for (let k = 1; k < ranked.length; k++) {
      // Fontes classificam pelo bruto (CBAt 3.11.4) ou líquido: comparamos o menor dos dois sinais.
      const prev = ranked[k - 1]!.r;
      const cur = ranked[k]!.r;
      const okGross = (prev.grossTimeMs ?? prev.reportedTimeMs ?? 0) <= (cur.grossTimeMs ?? cur.reportedTimeMs ?? Infinity);
      const okNet = (prev.netTimeMs ?? prev.reportedTimeMs ?? 0) <= (cur.netTimeMs ?? cur.reportedTimeMs ?? Infinity);
      if (!okGross && !okNet) {
        inversions++;
        if (inversions <= 20) issues.push({ ruleCode: "RANK_INCONSISTENT", severity: "WARNING", message: "Classificação fora da ordem dos tempos.", index: ranked[k]!.i });
      }
      if (prev.overallRank === cur.overallRank && primaryTime(prev) !== primaryTime(cur)) {
        issues.push({ ruleCode: "RANK_DUPLICATED", severity: "WARNING", message: `Posição ${cur.overallRank} repetida sem empate.`, index: ranked[k]!.i });
      }
    }

    // Outliers por IQR no log do tempo (só OPEN concluintes). Sinaliza, nunca altera.
    const times = group.filter((x) => x.r.sportClass === "OPEN" && x.r.finishStatus === "FINISHED").map((x) => ({ i: x.i, t: primaryTime(x.r) })).filter((x): x is { i: number; t: number } => x.t !== null);
    if (times.length >= 30) {
      const logs = times.map((x) => Math.log(x.t)).sort((a, b) => a - b);
      const q1 = quantile(logs, 0.25);
      const q3 = quantile(logs, 0.75);
      const iqr = q3 - q1;
      const lo = q1 - 3 * iqr;
      const hi = q3 + 3 * iqr;
      for (const x of times) {
        const lt = Math.log(x.t);
        if (lt < lo || lt > hi) issues.push({ ruleCode: "STATISTICAL_OUTLIER", severity: "WARNING", message: "Tempo atípico na distância.", index: x.i, details: { timeMs: x.t } });
      }
    }
  }
  return issues;
}

export function quantile(sorted: number[], q: number): number {
  if (sorted.length === 0) return NaN;
  const pos = (sorted.length - 1) * q;
  const lo = Math.floor(pos);
  const hi = Math.ceil(pos);
  return sorted[lo]! + (sorted[hi]! - sorted[lo]!) * (pos - lo);
}

function groupBy<T>(arr: T[], key: (x: T) => string): Map<string, T[]> {
  const m = new Map<string, T[]>();
  for (const x of arr) m.set(key(x), [...(m.get(key(x)) ?? []), x]);
  return m;
}

export interface EligibilityDecision {
  eligible: boolean;
  reasons: string[];
  resultVerificationStatus: ValidationStatus;
}

/**
 * Elegibilidade BASE para rankings (regras obrigatórias, independentes do Quality Score).
 * Exigências de percurso certificado ficam nas RankingRules (configuráveis por ranking).
 */
export function decideEligibility(r: NormalizedRaceResult, recordIssues: QualityIssue[]): EligibilityDecision {
  const reasons: string[] = [];
  if (r.finishStatus !== "FINISHED") reasons.push(`status:${r.finishStatus}`);
  if (primaryTime(r) === null) reasons.push("sem_tempo");
  if (r.sportClass === "UNKNOWN") reasons.push("classe_desconhecida");
  if (r.competitiveSex === "UNKNOWN") reasons.push("sexo_desconhecido");
  if (!r.declaredDistanceMm) reasons.push("distancia_desconhecida");
  for (const i of recordIssues) if (i.severity === "BLOCKER" || i.severity === "ERROR") reasons.push(`regra:${i.ruleCode}`);
  const uniq = [...new Set(reasons)];
  const blocker = recordIssues.some((i) => i.severity === "BLOCKER");
  const error = recordIssues.some((i) => i.severity === "ERROR");
  return {
    eligible: uniq.length === 0,
    reasons: uniq,
    resultVerificationStatus: blocker ? "UNDER_REVIEW" : error ? "CONFLICTED" : "VALIDATED",
  };
}
