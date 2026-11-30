import type { JobStatus, NormalizedRaceResult, SourcePolicy } from "@trb/shared";
import type { QualityIssue, QualityScore } from "@trb/integrity-engine";
import type { EventMetadata, ExtractionPartition, RawDocument } from "./adapter";

export interface SourceRecord {
  id: string;
  name: string;
  policy: SourcePolicy;
  policyReason: string | null;
  minIntervalMs: number;
  isOfficial: boolean;
}

export interface JobRecord {
  id: string;
  sourceId: string;
  adapterId: string;
  adapterVersion: string;
  status: JobStatus;
  mode: "sample" | "full" | "reprocess";
  sampleLimit: number | null;
  inputUrl: string | null;
  inputFileName: string | null;
  editionId: string | null;
  stats: Record<string, unknown>;
}

export interface Checkpoint {
  partitionKey: string;
  cursor: string | null;
  pagesDone: number;
  recordsDone: number;
  lastPageHash: string | null;
  completed: boolean;
  expectedTotal: number | null;
}

export interface StoredRawResult {
  id: string;
  partitionKey: string;
  record: Record<string, unknown>;
  recordSha256: string;
  rawDocumentUrl: string;
}

export interface ImportSummary {
  inserted: number;
  updated: number;
  unchanged: number;
  conflicts: number;
}

export interface ImportRow {
  result: NormalizedRaceResult;
  naturalKey: string;
  rawResultId: string;
  eligible: boolean;
  reasons: string[];
  issues: QualityIssue[];
}

/**
 * Persistência usada pelo pipeline. Implementação real: @trb/database (Postgres/PGlite).
 * Todas as escritas são idempotentes para permitir retomar e reexecutar sem duplicar.
 */
export interface PipelineStore {
  getSource(id: string): Promise<SourceRecord | null>;
  createJob(input: { sourceId: string; adapterId: string; adapterVersion: string; mode: JobRecord["mode"]; sampleLimit: number | null; inputUrl: string | null; inputFileName: string | null }): Promise<JobRecord>;
  getJob(id: string): Promise<JobRecord | null>;
  setJobStatus(id: string, status: JobStatus, patch?: { error?: string | null; stats?: Record<string, unknown>; editionId?: string }): Promise<void>;
  log(jobId: string, level: "debug" | "info" | "warn" | "error", message: string, code?: string, data?: unknown): Promise<void>;

  getCheckpoint(jobId: string, partitionKey: string): Promise<Checkpoint | null>;
  saveCheckpoint(jobId: string, cp: Checkpoint): Promise<void>;

  saveRawPage(
    jobId: string,
    sourceId: string,
    partitionKey: string,
    cursor: string | null,
    doc: RawDocument & { sha256: string; adapterId: string; adapterVersion: string },
    records: Array<{ record: Record<string, unknown>; sha256: string }>,
  ): Promise<number>;
  listRawResults(jobId: string): Promise<StoredRawResult[]>;
  markRawNormalization(items: Array<{ id: string; status: "NORMALIZED" | "FAILED" | "SKIPPED"; error?: string }>): Promise<void>;

  upsertEdition(sourceId: string, event: EventMetadata, partitions: ExtractionPartition[], declaredMm: Record<string, number | null>): Promise<{ editionId: string; distanceIds: Record<string, string> }>;
  importResults(jobId: string, editionId: string, distanceIds: Record<string, string>, rows: ImportRow[]): Promise<ImportSummary>;
  saveJobIssues(jobId: string, editionId: string | null, issues: Array<QualityIssue & { resultNaturalKey?: string; distanceKey?: string }>): Promise<void>;
}
