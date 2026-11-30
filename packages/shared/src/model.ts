import { z } from "zod";
import {
  COMPETITIVE_SEX,
  COURSE_STATUS,
  DIVISION,
  FINISH_STATUS,
  SPORT_CLASS,
  VALIDATION_STATUS,
  type FinishStatus,
} from "./enums";

/**
 * Modelo canônico de resultado (contrato entre adapters, integridade e banco).
 * Unidades: tempos em ms inteiros, distâncias em mm inteiros, pace em s/km.
 * Campos desconhecidos ficam null — nunca inventados.
 *
 * Identificadores de evento/edição/distância aqui são CHAVES NATURAIS da fonte
 * (slug/código). Os UUIDs internos são resolvidos na importação.
 */
export const normalizedRaceResultSchema = z.object({
  sourceId: z.string().min(1),
  externalResultId: z.string().nullable(),

  eventKey: z.string().min(1),
  editionKey: z.string().min(1),
  distanceKey: z.string().min(1),
  athleteId: z.string().uuid().nullable(),

  originalAthleteName: z.string().min(1),
  normalizedAthleteName: z.string().min(1),
  athleteNameKey: z.string().min(1),

  bibNumber: z.string().nullable(),

  competitiveSex: z.enum(COMPETITIVE_SEX),
  originalCategory: z.string().nullable(),
  normalizedCategory: z.string().nullable(),
  division: z.enum(DIVISION),
  sportClass: z.enum(SPORT_CLASS),
  ageGroup: z.string().nullable(),
  ageAtEvent: z.number().int().min(0).max(120).nullable(),
  birthYear: z.number().int().min(1900).max(2100).nullable(),

  nationality: z.string().nullable(),
  athleteCity: z.string().nullable(),
  athleteState: z.string().nullable(),

  originalTeamName: z.string().nullable(),
  teamKey: z.string().nullable(),

  originalDistanceLabel: z.string().nullable(),
  declaredDistanceMm: z.number().int().positive().nullable(),

  grossTimeMs: z.number().int().positive().nullable(),
  netTimeMs: z.number().int().positive().nullable(),
  /** Tempo oficial SOMENTE quando a fonte o declara como oficial. Não é derivado. */
  officialTimeMs: z.number().int().positive().nullable(),
  /**
   * Tempo publicado pela fonte SEM declarar se é bruto ou líquido (ex.: coluna "Tempo").
   * Mantido separado para não inventar a base do tempo.
   */
  reportedTimeMs: z.number().int().positive().nullable(),
  timePrecisionMs: z.number().int().positive().nullable(),

  paceSecondsPerKm: z.number().int().positive().nullable(),

  overallRank: z.number().int().positive().nullable(),
  genderRank: z.number().int().positive().nullable(),
  categoryRank: z.number().int().positive().nullable(),

  finishStatus: z.enum(FINISH_STATUS),

  sourceVerificationStatus: z.enum(VALIDATION_STATUS),
  courseVerificationStatus: z.enum(COURSE_STATUS),
  resultVerificationStatus: z.enum(VALIDATION_STATUS),
  identityVerificationStatus: z.enum(VALIDATION_STATUS),

  rankingEligible: z.boolean(),

  sourceUrl: z.string().min(1),
  /** sha256 do registro bruto (bronze) que originou este resultado. */
  sourceRecordHash: z.string().length(64),
  /** sha256 do conteúdo normalizado (detecta alterações na fonte entre extrações). */
  contentHash: z.string().length(64),

  extractedAt: z.string(),
  adapterId: z.string(),
  adapterVersion: z.string(),
});

export type NormalizedRaceResult = z.infer<typeof normalizedRaceResultSchema>;

const STATUS_MAP: Array<[RegExp, FinishStatus]> = [
  [/^(dnf|abandon|abandono|nao completou|não completou|nc|did not finish)$/i, "DNF"],
  [/^(dns|nao largou|não largou|ausente|did not start)$/i, "DNS"],
  [/^(dsq|dq|desclassificado|desclassificada|disqualified)$/i, "DSQ"],
  [/^(finished|concluiu|completou|ok|fin)$/i, "FINISHED"],
];

export function parseFinishStatus(value: unknown, hasTime: boolean): FinishStatus {
  const s = String(value ?? "").trim();
  for (const [re, st] of STATUS_MAP) if (re.test(s)) return st;
  if (s === "") return hasTime ? "FINISHED" : "UNKNOWN";
  return hasTime ? "FINISHED" : "UNKNOWN";
}
