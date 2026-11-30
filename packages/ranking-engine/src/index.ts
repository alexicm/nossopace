import { hashObject, type CompetitiveSex, type CourseStatus, type SportClass, type StandardDistanceKey, type TimeBasis } from "@trb/shared";

/**
 * Ranking Engine: função pura e determinística. Mesmas entradas + mesma regra => mesma saída
 * (verificável por datasetHash/outputHash). Regras são versionadas e nunca alteradas in-place.
 */
export interface RankingRule {
  id: string;
  version: number;
  title: string;
  distance: StandardDistanceKey;
  season: { from: string; to: string } | null; // datas ISO inclusivas; null = histórico
  sex: CompetitiveSex | "ALL";
  sportClass: SportClass; // nunca mistura classes
  /** Bases de tempo aceitas, em ordem de preferência. */
  timeBasis: TimeBasis[];
  requireCertifiedCourse: boolean;
  /** Melhor marca por competidor (true) ou todas as marcas (false). */
  bestPerCompetitor: boolean;
  limit: number;
  methodology: string;
}

export interface RankableResult {
  id: string;
  athleteId: string | null;
  displayName: string;
  sex: CompetitiveSex;
  sportClass: SportClass;
  standardDistance: StandardDistanceKey | null;
  eventDate: string | null;
  editionId: string;
  eventName: string;
  sourceId: string;
  eligible: boolean;
  reasons: string[];
  courseStatus: CourseStatus;
  times: Partial<Record<TimeBasis, number | null>>;
  teamName?: string | null;
  ageGroup?: string | null;
}

export interface RankingEntry {
  position: number;
  tied: boolean;
  competitorKey: string;
  athleteId: string | null;
  resultId: string;
  displayName: string;
  timeMs: number;
  timeBasis: TimeBasis;
  eventName: string;
  eventDate: string | null;
  teamName: string | null;
}

export interface RankingSnapshot {
  ruleId: string;
  ruleVersion: number;
  scope: Record<string, unknown>;
  entries: RankingEntry[];
  exclusions: Array<{ resultId: string; reason: string }>;
  resultsConsidered: number;
  resultsEligible: number;
  sourcesUsed: string[];
  editionsUsed: string[];
  coverage: { editions: number; events: string[]; competitorsIdentified: number; competitorsUnresolved: number; basisUsed: Record<string, number> };
  datasetHash: string;
  outputHash: string;
}

export function computeRanking(rule: RankingRule, input: RankableResult[]): RankingSnapshot {
  // Ordem canônica de entrada: o resultado não depende da ordem em que os dados chegam.
  const results = [...input].sort((a, b) => a.id.localeCompare(b.id));
  const inScope = results.filter(
    (r) => r.standardDistance === rule.distance && (!rule.season || (r.eventDate !== null && r.eventDate >= rule.season.from && r.eventDate <= rule.season.to)),
  );
  const exclusions: RankingSnapshot["exclusions"] = [];
  const candidates: Array<{ r: RankableResult; timeMs: number; basis: TimeBasis }> = [];

  for (const r of inScope) {
    const reasons: string[] = [];
    if (!r.eligible) reasons.push(...(r.reasons.length ? r.reasons : ["inelegivel"]));
    if (rule.sex !== "ALL" && r.sex !== rule.sex) continue; // fora do recorte, não é exclusão
    if (r.sportClass !== rule.sportClass) {
      if (rule.sex === "ALL" || r.sex === rule.sex) reasons.push(`classe:${r.sportClass}`);
    }
    if (rule.requireCertifiedCourse && r.courseStatus !== "CERTIFIED") reasons.push(`percurso:${r.courseStatus}`);
    const basis = rule.timeBasis.find((b) => typeof r.times[b] === "number" && r.times[b]! > 0);
    if (!basis) reasons.push("sem_tempo_na_base_exigida");
    if (reasons.length) {
      for (const reason of new Set(reasons)) exclusions.push({ resultId: r.id, reason });
      continue;
    }
    candidates.push({ r, timeMs: r.times[basis!]!, basis: basis! });
  }

  // Desempate determinístico: tempo, data (quem fez primeiro), id.
  const cmp = (a: (typeof candidates)[number], b: (typeof candidates)[number]) =>
    a.timeMs - b.timeMs || (a.r.eventDate ?? "9999").localeCompare(b.r.eventDate ?? "9999") || a.r.id.localeCompare(b.r.id);
  candidates.sort(cmp);

  const competitorKey = (r: RankableResult) => (r.athleteId ? `athlete:${r.athleteId}` : `result:${r.id}`);
  const chosen: typeof candidates = [];
  const seen = new Set<string>();
  for (const c of candidates) {
    const k = competitorKey(c.r);
    if (rule.bestPerCompetitor && seen.has(k)) {
      exclusions.push({ resultId: c.r.id, reason: "nao_e_melhor_marca_do_atleta" });
      continue;
    }
    seen.add(k);
    chosen.push(c);
  }

  const entries: RankingEntry[] = [];
  for (let i = 0; i < Math.min(chosen.length, rule.limit); i++) {
    const c = chosen[i]!;
    const prev = entries[i - 1];
    const tiedWithPrev = prev !== undefined && prev.timeMs === c.timeMs;
    const position = tiedWithPrev ? prev.position : i + 1; // ranking de competição: 1,2,2,4
    if (tiedWithPrev) prev.tied = true;
    entries.push({
      position,
      tied: tiedWithPrev,
      competitorKey: competitorKey(c.r),
      athleteId: c.r.athleteId,
      resultId: c.r.id,
      displayName: c.r.displayName,
      timeMs: c.timeMs,
      timeBasis: c.basis,
      eventName: c.r.eventName,
      eventDate: c.r.eventDate,
      teamName: c.r.teamName ?? null,
    });
  }

  const eligibleIds = new Set(candidates.map((c) => c.r.id));
  const editions = [...new Set(chosen.map((c) => c.r.editionId))].sort();
  const basisUsed: Record<string, number> = {};
  for (const e of entries) basisUsed[e.timeBasis] = (basisUsed[e.timeBasis] ?? 0) + 1;

  const datasetHash = hashObject({ rule: { id: rule.id, v: rule.version }, data: inScope.map((r) => [r.id, r.eligible, r.sex, r.sportClass, r.courseStatus, r.times, r.athleteId, r.eventDate]) });
  const snapshotCore = {
    ruleId: rule.id,
    ruleVersion: rule.version,
    scope: { distance: rule.distance, season: rule.season, sex: rule.sex, sportClass: rule.sportClass, timeBasis: rule.timeBasis, requireCertifiedCourse: rule.requireCertifiedCourse },
    entries,
    exclusions: exclusions.sort((a, b) => a.resultId.localeCompare(b.resultId) || a.reason.localeCompare(b.reason)),
    resultsConsidered: inScope.filter((r) => rule.sex === "ALL" || r.sex === rule.sex).length,
    resultsEligible: eligibleIds.size,
    sourcesUsed: [...new Set(chosen.map((c) => c.r.sourceId))].sort(),
    editionsUsed: editions,
    coverage: {
      editions: editions.length,
      events: [...new Set(chosen.map((c) => c.r.eventName))].sort(),
      competitorsIdentified: entries.filter((e) => e.athleteId).length,
      competitorsUnresolved: entries.filter((e) => !e.athleteId).length,
      basisUsed,
    },
    datasetHash,
  };
  return { ...snapshotCore, outputHash: hashObject(snapshotCore) };
}

export const DEFAULT_RULES: RankingRule[] = (["5K", "10K", "HALF_MARATHON", "MARATHON"] as const).flatMap((distance) =>
  (["F", "M"] as const).map((sex) => ({
    id: `brasil-open-${distance.toLowerCase()}-${sex.toLowerCase()}`,
    version: 1,
    title: `Ranking Brasil · ${distance === "HALF_MARATHON" ? "Meia maratona" : distance === "MARATHON" ? "Maratona" : distance} · ${sex === "F" ? "Feminino" : "Masculino"}`,
    distance,
    season: null,
    sex,
    sportClass: "OPEN" as const,
    timeBasis: ["official", "gross", "net", "reported"] as TimeBasis[],
    requireCertifiedCourse: false,
    bestPerCompetitor: true,
    limit: 1000,
    methodology:
      "Versão 1 (provisória). Inclui só resultados elegíveis (concluinte, com tempo, sexo e classe conhecidos, sem erro de integridade), " +
      "apenas classe OPEN (cadeirantes e classes paralímpicas têm rankings próprios). Tempo: oficial; na falta, bruto; depois líquido; " +
      "depois o tempo publicado sem base declarada (marcado). Percurso certificado ainda não é exigido nesta versão (indicado em cada marca). " +
      "Enquanto o Athlete ID não está resolvido, cada resultado conta como um competidor (sem fundir por nome). " +
      "Desempate: tempo, data da prova, id do resultado.",
  })),
);

export { buildRankings, type SnapshotDb } from "./snapshots";
