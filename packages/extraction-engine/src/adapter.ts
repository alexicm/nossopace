import type { Logger, NormalizedRaceResult } from "@trb/shared";
import type { MappedRecord, NormalizeContext, NormalizeOutcome } from "@trb/integrity-engine";
import type { FetchResult, SourceAccessPolicy } from "./http";

/** Entrada de uma extração: URL pública permitida ou arquivo autorizado. */
export interface SourceInput {
  url?: string;
  file?: { name: string; bytes: Uint8Array; contentType?: string };
  /** Configuração declarativa (Extractor Studio), quando o adapter é genérico. */
  config?: unknown;
}

export interface EventMetadata {
  eventKey: string;
  eventName: string;
  editionKey: string;
  year: number;
  editionNumber?: number | null;
  eventDate?: string | null;
  city?: string | null;
  state?: string | null;
  timingCompany?: string | null;
  resultsUrl?: string | null;
}

/** Partição de extração (normalmente uma distância/modalidade ou um arquivo). */
export interface ExtractionPartition {
  key: string;
  distanceKey: string;
  distanceLabel: string;
  url?: string;
  expectedTotal?: number | null;
}

export interface DiscoveryResult {
  event: EventMetadata;
  partitions: ExtractionPartition[];
  notes?: string[];
}

export interface RawDocument {
  url: string;
  contentType: string | null;
  bytes: Uint8Array;
  /** Texto a guardar inline no Bronze (HTML/JSON/CSV); binários vão para o Storage. */
  inlineText?: string | null;
}

export interface ExtractionPage {
  records: Record<string, unknown>[];
  rawDocument: RawDocument;
  nextCursor: string | null;
  expectedTotal?: number | null;
  /** Assinatura da estrutura (colunas/campos) para detectar mudança de schema. */
  schemaFingerprint?: string;
}

export interface ExtractionContext {
  jobId: string;
  input: SourceInput;
  policy: SourceAccessPolicy;
  fetch(url: string): Promise<FetchResult>;
  logger: Logger;
  signal?: AbortSignal;
}

/**
 * Contrato comum dos adapters (seção 09, ajustado à realidade das fontes):
 *  detect -> discover (evento + partições) -> extractPage (cursor/checkpoint) -> mapRecord.
 * Normalização e validação são centrais (Integrity Engine).
 */
export interface RaceSourceAdapter {
  readonly id: string;
  readonly version: string;
  readonly sourceId: string;
  readonly strategy: "api" | "file" | "http_json" | "html_static" | "browser" | "pdf" | "ai_assisted";
  readonly expectedSchemaFingerprint?: string;

  detect(input: SourceInput): boolean;
  discover(ctx: ExtractionContext): Promise<DiscoveryResult>;
  extractPage(ctx: ExtractionContext, partition: ExtractionPartition, cursor: string | null): Promise<ExtractionPage>;
  mapRecord(record: Record<string, unknown>, partition: ExtractionPartition): MappedRecord;
  naturalKey?(r: NormalizedRaceResult): string;
}

export type Normalizer = (m: MappedRecord, ctx: NormalizeContext) => NormalizeOutcome;

export class AdapterRegistry {
  private adapters: RaceSourceAdapter[] = [];
  register(a: RaceSourceAdapter): this {
    if (this.adapters.some((x) => x.id === a.id)) throw new Error(`adapter duplicado: ${a.id}`);
    this.adapters.push(a);
    return this;
  }
  get(id: string): RaceSourceAdapter | undefined {
    return this.adapters.find((a) => a.id === id);
  }
  detect(input: SourceInput): RaceSourceAdapter | undefined {
    return this.adapters.find((a) => a.detect(input));
  }
  list(): RaceSourceAdapter[] {
    return [...this.adapters];
  }
}

export function defaultNaturalKey(r: NormalizedRaceResult): string {
  if (r.externalResultId) return `ext:${r.externalResultId}`;
  if (r.bibNumber) return `bib:${r.bibNumber}`;
  return `attr:${r.athleteNameKey}|${r.officialTimeMs ?? r.netTimeMs ?? r.grossTimeMs ?? r.reportedTimeMs ?? ""}|${r.originalCategory ?? ""}`;
}
