import {
  cleanText,
  displayName,
  hashObject,
  nameKey,
  normalizeCategory,
  normalizedRaceResultSchema,
  paceSecondsPerKm,
  parseDistanceLabel,
  parseFinishStatus,
  parseRaceTime,
  parseSex,
  teamKey,
  type CourseStatus,
  type NormalizedRaceResult,
} from "@trb/shared";

/**
 * Registro "mapeado": campos da fonte já associados a nomes canônicos, mas ainda como texto.
 * É o que um adapter (ou uma configuração do Extractor Studio) produz.
 */
export interface MappedRecord {
  externalResultId?: string | null;
  athleteName?: string | null;
  bibNumber?: string | null;
  sex?: string | null;
  category?: string | null;
  distanceLabel?: string | null;
  grossTime?: string | null;
  netTime?: string | null;
  officialTime?: string | null;
  reportedTime?: string | null;
  pace?: string | null;
  overallRank?: string | number | null;
  genderRank?: string | number | null;
  categoryRank?: string | number | null;
  status?: string | null;
  teamName?: string | null;
  city?: string | null;
  state?: string | null;
  nationality?: string | null;
  age?: string | number | null;
  birthYear?: string | number | null;
}

export interface NormalizeContext {
  sourceId: string;
  eventKey: string;
  editionKey: string;
  distanceKey: string;
  sourceUrl: string;
  sourceRecordHash: string;
  adapterId: string;
  adapterVersion: string;
  extractedAt: string;
  /** Status de percurso conhecido para a distância (vem de course_certifications). */
  courseStatus?: CourseStatus;
  /** Fonte oficial do evento? (cronometragem oficial / organizador) */
  officialSource?: boolean;
}

export type NormalizeOutcome = { ok: true; value: NormalizedRaceResult } | { ok: false; error: string };

export function normalizeRecord(m: MappedRecord, ctx: NormalizeContext): NormalizeOutcome {
  const originalName = cleanText(m.athleteName);
  if (!originalName) return { ok: false, error: "nome do atleta ausente" };

  const gross = parseRaceTime(m.grossTime);
  const net = parseRaceTime(m.netTime);
  const official = parseRaceTime(m.officialTime);
  const reported = parseRaceTime(m.reportedTime);
  const anyTime = official ?? net ?? gross ?? reported;
  const precision = [gross, net, official, reported].filter(Boolean).map((t) => t!.precisionMs);

  const cat = normalizeCategory(m.category, m.sex);
  const sex = cat.sex !== "UNKNOWN" ? cat.sex : m.category ? "UNKNOWN" : parseSex(m.sex);
  const dist = parseDistanceLabel(m.distanceLabel ?? ctx.distanceKey);
  // Modalidade não pedestre no rótulo da distância (ex.: "ACD 42K") prevalece sobre a categoria.
  const sportClass = dist.nonStandardModality && cat.sportClass === "OPEN" ? "UNKNOWN" : cat.sportClass;

  const age = toInt(m.age);
  const birthYear = toInt(m.birthYear);

  const draft = {
    sourceId: ctx.sourceId,
    externalResultId: cleanText(m.externalResultId ?? null) || null,
    eventKey: ctx.eventKey,
    editionKey: ctx.editionKey,
    distanceKey: ctx.distanceKey,
    athleteId: null,
    originalAthleteName: originalName,
    normalizedAthleteName: displayName(originalName),
    athleteNameKey: nameKey(originalName),
    bibNumber: cleanText(m.bibNumber ?? null).replace(/^0+(?=\d)/, "") || null,
    competitiveSex: sex,
    originalCategory: cleanText(m.category ?? null) || null,
    normalizedCategory: cat.normalized,
    division: cat.division,
    sportClass,
    ageGroup: cat.ageGroup,
    ageAtEvent: age !== null && age >= 0 && age <= 120 ? age : null,
    birthYear: birthYear !== null && birthYear >= 1900 && birthYear <= 2100 ? birthYear : null,
    nationality: cleanText(m.nationality ?? null) || null,
    athleteCity: cleanText(m.city ?? null) ? displayName(m.city) : null,
    athleteState: normalizeState(m.state),
    originalTeamName: cleanTeam(m.teamName),
    teamKey: cleanTeam(m.teamName) ? teamKey(m.teamName) || null : null,
    originalDistanceLabel: cleanText(m.distanceLabel ?? null) || null,
    declaredDistanceMm: dist.declaredMm,
    grossTimeMs: gross?.ms ?? null,
    netTimeMs: net?.ms ?? null,
    officialTimeMs: official?.ms ?? null,
    reportedTimeMs: reported?.ms ?? null,
    timePrecisionMs: precision.length ? Math.min(...precision) : null,
    paceSecondsPerKm: parsePace(m.pace) ?? (anyTime && dist.declaredMm ? paceSecondsPerKm(anyTime.ms, dist.declaredMm) : null),
    overallRank: toPositiveInt(m.overallRank),
    genderRank: toPositiveInt(m.genderRank),
    categoryRank: toPositiveInt(m.categoryRank),
    finishStatus: parseFinishStatus(m.status, anyTime !== null),
    sourceVerificationStatus: ctx.officialSource ? "VALIDATED" : "PENDING",
    courseVerificationStatus: ctx.courseStatus ?? "UNKNOWN",
    resultVerificationStatus: "PENDING",
    identityVerificationStatus: "PENDING",
    rankingEligible: false,
    sourceUrl: ctx.sourceUrl,
    sourceRecordHash: ctx.sourceRecordHash,
    contentHash: "0".repeat(64),
    extractedAt: ctx.extractedAt,
    adapterId: ctx.adapterId,
    adapterVersion: ctx.adapterVersion,
  } satisfies NormalizedRaceResult;

  // contentHash: só campos esportivos (detecta mudança real na fonte, não de metadados).
  draft.contentHash = hashObject({
    n: draft.originalAthleteName, b: draft.bibNumber, c: draft.originalCategory, s: draft.competitiveSex,
    g: draft.grossTimeMs, nt: draft.netTimeMs, o: draft.officialTimeMs, r: draft.reportedTimeMs,
    or: draft.overallRank, gr: draft.genderRank, cr: draft.categoryRank, f: draft.finishStatus, t: draft.originalTeamName,
  });

  const parsed = normalizedRaceResultSchema.safeParse(draft);
  if (!parsed.success) return { ok: false, error: parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ") };
  return { ok: true, value: parsed.data };
}

function toInt(v: unknown): number | null {
  if (v === null || v === undefined || v === "") return null;
  const n = Number(String(v).replace(/[^\d-]/g, ""));
  return Number.isFinite(n) && String(v).match(/\d/) ? Math.trunc(n) : null;
}
function toPositiveInt(v: unknown): number | null {
  const n = toInt(v);
  return n !== null && n > 0 ? n : null;
}
function parsePace(v: unknown): number | null {
  const t = parseRaceTime(typeof v === "string" ? v.replace(/\/?\s*km$/i, "").trim() : v);
  return t ? Math.round(t.ms / 1000) : null;
}
const UFS = new Set("AC AL AP AM BA CE DF ES GO MA MT MS MG PA PB PR PE PI RJ RN RS RO RR SC SP SE TO".split(" "));
function normalizeState(v: unknown): string | null {
  const s = cleanText(String(v ?? "")).toUpperCase();
  return UFS.has(s) ? s : null;
}
function cleanTeam(v: unknown): string | null {
  const s = cleanText(String(v ?? ""));
  if (!s || /^(-+|—|avulso|sem equipe|individual|nenhuma?)$/i.test(s)) return null;
  return s;
}
