/**
 * Enums de domínio. Os valores são persistidos no banco como texto com CHECK constraints
 * (ver supabase/migrations). Mantenha os dois lados sincronizados.
 */

export const FINISH_STATUS = ["FINISHED", "DNS", "DNF", "DSQ", "UNKNOWN"] as const;
export type FinishStatus = (typeof FINISH_STATUS)[number];

export const VALIDATION_STATUS = [
  "PENDING",
  "VALIDATED",
  "CONFLICTED",
  "REJECTED",
  "UNDER_REVIEW",
  "CORRECTED",
] as const;
export type ValidationStatus = (typeof VALIDATION_STATUS)[number];

export const COURSE_STATUS = ["CERTIFIED", "NOT_CERTIFIED", "UNKNOWN", "EXPIRED"] as const;
export type CourseStatus = (typeof COURSE_STATUS)[number];

export const EVENT_STATUS = [
  "DISCOVERED",
  "PENDING_REVIEW",
  "SCHEDULED",
  "CONFIRMED",
  "COMPLETED",
  "RESULTS_PENDING",
  "RESULTS_AVAILABLE",
  "EXTRACTION_PENDING",
  "IMPORTED",
  "UPDATED",
  "CANCELLED",
] as const;
export type EventStatus = (typeof EVENT_STATUS)[number];

export const JOB_STATUS = [
  "PENDING",
  "RUNNING",
  "PAUSED",
  "CANCELLED",
  "FAILED",
  "COMPLETED",
  "BLOCKED",
] as const;
export type JobStatus = (typeof JOB_STATUS)[number];

/** Sexo competitivo declarado pela fonte (categoria/coluna). Nunca inferido pelo nome. */
export const COMPETITIVE_SEX = ["F", "M", "X", "UNKNOWN"] as const;
export type CompetitiveSex = (typeof COMPETITIVE_SEX)[number];

/**
 * Classe esportiva. OPEN = corrida a pé convencional.
 * Resultados com classe diferente de OPEN nunca entram em rankings OPEN.
 * UNKNOWN bloqueia elegibilidade até revisão.
 */
export const SPORT_CLASS = [
  "OPEN",
  "WHEELCHAIR",
  "HANDCYCLE",
  "VISUAL_IMPAIRMENT",
  "HEARING_IMPAIRMENT",
  "INTELLECTUAL_IMPAIRMENT",
  "LIMB_IMPAIRMENT",
  "OTHER_PARA",
  "UNKNOWN",
] as const;
export type SportClass = (typeof SPORT_CLASS)[number];

export const DIVISION = ["ELITE", "GENERAL", "AGE_GROUP", "UNKNOWN"] as const;
export type Division = (typeof DIVISION)[number];

/** Política de coleta de uma fonte. BLOCKED impede qualquer requisição automatizada. */
export const SOURCE_POLICY = ["ALLOWED", "LICENSED", "MANUAL_UPLOAD_ONLY", "BLOCKED", "UNREVIEWED"] as const;
export type SourcePolicy = (typeof SOURCE_POLICY)[number];

export const TIME_BASIS = ["official", "gross", "net", "reported"] as const;
export type TimeBasis = (typeof TIME_BASIS)[number];
