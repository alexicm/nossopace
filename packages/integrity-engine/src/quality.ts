import type { NormalizedRaceResult } from "@trb/shared";
import type { QualityIssue } from "./rules";

/**
 * Data Quality Score (0–100) de um conjunto de resultados (extração, evento ou fonte).
 * Cada componente vai de 0 a 1 e tem peso explícito; o detalhamento é exibido no OS.
 * O score NÃO substitui regras de elegibilidade.
 */
export interface QualityComponent {
  key: string;
  label: string;
  weight: number;
  value: number; // 0..1
  criteria: string;
}

export interface QualityScore {
  score: number;
  components: QualityComponent[];
  sampleSize: number;
}

export interface QualityContext {
  sourceReliability?: number; // 0..1 (fonte oficial/licenciada)
  expectedTotal?: number | null; // total anunciado pela fonte
  daysSinceExtraction?: number;
}

export function computeQualityScore(records: NormalizedRaceResult[], issues: QualityIssue[], ctx: QualityContext = {}): QualityScore {
  const n = records.length;
  if (n === 0) return { score: 0, components: [], sampleSize: 0 };

  const fieldsFilled = (r: NormalizedRaceResult) => {
    const keys: (keyof NormalizedRaceResult)[] = ["bibNumber", "originalCategory", "grossTimeMs", "netTimeMs", "reportedTimeMs", "overallRank", "competitiveSex"];
    return keys.filter((k) => r[k] !== null && r[k] !== "UNKNOWN").length / keys.length;
  };
  const errorIdx = new Set(issues.filter((i) => i.index !== undefined && (i.severity === "ERROR" || i.severity === "BLOCKER")).map((i) => i.index!));
  const dupIdx = new Set(issues.filter((i) => i.ruleCode.startsWith("DUPLICATE")).map((i) => i.index!));
  const inconsistent = issues.filter((i) => i.ruleCode === "RANK_INCONSISTENT" || i.ruleCode === "PACE_MISMATCH" || i.ruleCode === "RANK_DUPLICATED").length;
  const traceable = records.filter((r) => r.sourceUrl && r.sourceRecordHash && r.adapterVersion).length;

  const components: QualityComponent[] = [
    { key: "completeness", label: "Completude", weight: 0.2, value: avg(records.map(fieldsFilled)), criteria: "Proporção de campos-chave preenchidos (peito, categoria, tempos, posição, sexo)." },
    { key: "validity", label: "Validade", weight: 0.2, value: 1 - errorIdx.size / n, criteria: "Registros sem erro ou bloqueio de validação." },
    { key: "uniqueness", label: "Unicidade", weight: 0.1, value: 1 - dupIdx.size / n, criteria: "Registros sem duplicidade de peito/registro." },
    { key: "consistency", label: "Consistência", weight: 0.15, value: Math.max(0, 1 - inconsistent / n), criteria: "Classificação e pace coerentes com os tempos." },
    { key: "timeliness", label: "Atualidade", weight: 0.05, value: ctx.daysSinceExtraction === undefined ? 1 : Math.max(0, 1 - ctx.daysSinceExtraction / 365), criteria: "Extração recente (decai em 1 ano)." },
    { key: "traceability", label: "Rastreabilidade", weight: 0.1, value: traceable / n, criteria: "Origem, hash do bruto e versão do adapter presentes." },
    {
      key: "coverage",
      label: "Cobertura",
      weight: 0.1,
      value: ctx.expectedTotal ? Math.min(1, n / ctx.expectedTotal) : 0.5,
      criteria: ctx.expectedTotal ? `Extraídos ÷ total anunciado (${ctx.expectedTotal}).` : "Sem total anunciado pela fonte: valor neutro 0,5.",
    },
    { key: "source", label: "Confiabilidade da fonte", weight: 0.1, value: ctx.sourceReliability ?? 0.5, criteria: "Fonte oficial/licenciada = 1; desconhecida = 0,5." },
  ];
  const score = Math.round(components.reduce((s, c) => s + c.weight * c.value, 0) * 1000) / 10;
  return { score, components, sampleSize: n };
}

function avg(xs: number[]): number {
  return xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0;
}
