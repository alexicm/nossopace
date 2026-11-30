import { z } from "zod";
import { cleanText, sha256, slugify } from "@trb/shared";
import type { MappedRecord } from "@trb/integrity-engine";
import type { DiscoveryResult, ExtractionContext, ExtractionPage, ExtractionPartition, RaceSourceAdapter, SourceInput } from "@trb/extraction-engine";

/**
 * Formato declarativo do Extractor Studio para arquivos tabulares (CSV, XLSX, JSON).
 * Não permite execução de código: só mapeamento de colunas e transformações de uma allowlist.
 */
export const CANONICAL_FIELDS = [
  "externalResultId", "athleteName", "bibNumber", "sex", "category", "distanceLabel",
  "grossTime", "netTime", "officialTime", "reportedTime", "pace",
  "overallRank", "genderRank", "categoryRank", "status", "teamName", "city", "state", "nationality", "age", "birthYear",
] as const;

const transformSchema = z.discriminatedUnion("op", [
  z.object({ op: z.literal("trim") }),
  z.object({ op: z.literal("upper") }),
  z.object({ op: z.literal("lower") }),
  z.object({ op: z.literal("replace"), from: z.string().max(100), to: z.string().max(100) }),
  z.object({ op: z.literal("map"), values: z.record(z.string(), z.string()) }),
  z.object({ op: z.literal("split"), separator: z.string().max(5), index: z.number().int().min(0).max(10) }),
]);

export const fileTableConfigSchema = z.object({
  kind: z.literal("file-table"),
  configVersion: z.literal(1),
  sourceId: z.string().min(1).default("manual_upload"),
  format: z.enum(["csv", "xlsx", "json"]),
  csv: z.object({ delimiter: z.string().max(1).optional(), encoding: z.enum(["utf-8", "latin1"]).default("utf-8") }).optional(),
  xlsx: z.object({ sheet: z.string().optional() }).optional(),
  json: z.object({ recordsPath: z.string().max(100).optional() }).optional(),
  headerRow: z.number().int().min(1).max(50).default(1),
  event: z.object({
    eventName: z.string().min(1),
    year: z.number().int().min(1900).max(2100),
    editionNumber: z.number().int().positive().nullable().optional(),
    eventDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
    city: z.string().nullable().optional(),
    state: z.string().length(2).nullable().optional(),
    timingCompany: z.string().nullable().optional(),
    resultsUrl: z.string().url().nullable().optional(),
  }),
  /** Distância: coluna do arquivo ou valor fixo (um arquivo por distância). */
  distance: z.union([z.object({ column: z.string() }), z.object({ fixed: z.string() })]),
  columns: z.partialRecord(z.enum(CANONICAL_FIELDS), z.string()),
  transforms: z.partialRecord(z.enum(CANONICAL_FIELDS), z.array(transformSchema).max(10)).optional(),
  authorization: z.string().min(3).describe("Como o arquivo foi obtido/autorizado (obrigatório)."),
});
export type FileTableConfig = z.infer<typeof fileTableConfigSchema>;

/** JSON Schema publicado para o Extractor Studio e para o Schema Mapping Agent. */
export const fileTableConfigJsonSchema = z.toJSONSchema(fileTableConfigSchema, { io: "input" });

export class FileTableAdapter implements RaceSourceAdapter {
  readonly id = "file-table";
  readonly version = "1.0.0";
  readonly sourceId: string;
  readonly strategy = "file" as const;
  private rowsCache = new Map<string, Record<string, string>[]>();

  constructor(sourceId = "manual_upload") {
    this.sourceId = sourceId;
  }

  detect(input: SourceInput): boolean {
    return !!input.file && /\.(csv|xlsx|json)$/i.test(input.file.name) && (input.config as { kind?: string } | undefined)?.kind === "file-table";
  }

  private config(ctx: ExtractionContext): FileTableConfig {
    return fileTableConfigSchema.parse(ctx.input.config);
  }

  async discover(ctx: ExtractionContext): Promise<DiscoveryResult> {
    const cfg = this.config(ctx);
    const rows = await this.rows(ctx, cfg);
    const labels = "fixed" in cfg.distance ? [cfg.distance.fixed] : [...new Set(rows.map((r) => cleanText(r[(cfg.distance as { column: string }).column])).filter(Boolean))];
    return {
      event: { ...cfg.event, eventKey: slugify(cfg.event.eventName), editionKey: String(cfg.event.year) },
      partitions: labels.map((l) => ({ key: `dist:${l}`, distanceKey: l.toUpperCase().replace(/\s+/g, ""), distanceLabel: l })),
      notes: [`${rows.length} linhas; autorização: ${cfg.authorization}`],
    };
  }

  async extractPage(ctx: ExtractionContext, partition: ExtractionPartition, cursor: string | null): Promise<ExtractionPage> {
    const cfg = this.config(ctx);
    const rows = await this.rows(ctx, cfg);
    const PAGE = 1000;
    const offset = cursor ? Number(cursor) : 0;
    const mine = "fixed" in cfg.distance ? rows : rows.filter((r) => cleanText(r[(cfg.distance as { column: string }).column]) === partition.distanceLabel);
    const slice = mine.slice(offset, offset + PAGE);
    const file = ctx.input.file!;
    const header = Object.keys(rows[0] ?? {});
    return {
      records: slice.map((r) => ({ ...r, __distance: partition.distanceLabel })),
      rawDocument: {
        url: `file://${file.name}`,
        contentType: file.contentType ?? null,
        // Bronze: o arquivo inteiro só na primeira página; páginas seguintes guardam o recorte.
        bytes: offset === 0 ? file.bytes : new TextEncoder().encode(JSON.stringify(slice)),
        inlineText: cfg.format === "xlsx" ? null : offset === 0 ? new TextDecoder().decode(file.bytes).slice(0, 512 * 1024) : JSON.stringify(slice),
      },
      nextCursor: offset + PAGE < mine.length ? String(offset + PAGE) : null,
      schemaFingerprint: sha256(header.join("|")).slice(0, 16),
    };
  }

  mapRecord(record: Record<string, unknown>, partition: ExtractionPartition): MappedRecord {
    // A configuração foi validada em discover/extractPage; aqui ela vem embutida no registro.
    const cfg = this.lastConfig!;
    const out: Record<string, string | null> = {};
    for (const [field, column] of Object.entries(cfg.columns)) {
      let v = record[column!] == null ? null : String(record[column!]);
      for (const t of cfg.transforms?.[field as keyof typeof cfg.columns] ?? []) v = applyTransform(v, t);
      out[field] = v;
    }
    out.distanceLabel ??= partition.distanceLabel;
    return out as MappedRecord;
  }

  private lastConfig: FileTableConfig | null = null;

  private async rows(ctx: ExtractionContext, cfg: FileTableConfig): Promise<Record<string, string>[]> {
    this.lastConfig = cfg;
    const file = ctx.input.file;
    if (!file) throw new Error("arquivo ausente");
    if (file.bytes.byteLength > 50 * 1024 * 1024) throw new Error("arquivo maior que 50 MB");
    const key = sha256(file.bytes);
    const cached = this.rowsCache.get(key);
    if (cached) return cached;
    const rows = await parseTable(file.bytes, cfg);
    this.rowsCache.set(key, rows);
    return rows;
  }
}

/** Usado também pelo pipeline ao reprocessar sem passar por discover. */
export function bindConfig(adapter: FileTableAdapter, config: unknown) {
  (adapter as unknown as { lastConfig: FileTableConfig }).lastConfig = fileTableConfigSchema.parse(config);
}

export async function parseTable(bytes: Uint8Array, cfg: Pick<FileTableConfig, "format" | "csv" | "xlsx" | "json" | "headerRow">): Promise<Record<string, string>[]> {
  if (cfg.format === "csv") {
    const { parse } = await import("csv-parse/sync");
    const text = new TextDecoder(cfg.csv?.encoding === "latin1" ? "latin1" : "utf-8").decode(bytes).replace(/^﻿/, "");
    const delimiter = cfg.csv?.delimiter ?? (text.split("\n")[0]!.split(";").length > text.split("\n")[0]!.split(",").length ? ";" : ",");
    const rows = parse(text, { delimiter, columns: true, skip_empty_lines: true, relax_column_count: true, from_line: cfg.headerRow, trim: true }) as Record<string, string>[];
    return rows;
  }
  if (cfg.format === "json") {
    const data = JSON.parse(new TextDecoder().decode(bytes));
    let arr: unknown = data;
    for (const k of (cfg.json?.recordsPath ?? "").split(".").filter(Boolean)) arr = (arr as Record<string, unknown>)?.[k];
    if (!Array.isArray(arr)) throw new Error("recordsPath não aponta para uma lista");
    return arr.map((r) => Object.fromEntries(Object.entries(r as Record<string, unknown>).map(([k, v]) => [k, v == null ? "" : String(v)])));
  }
  const ExcelJS = (await import("exceljs")).default;
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(Buffer.from(bytes) as never);
  const ws = cfg.xlsx?.sheet ? wb.getWorksheet(cfg.xlsx.sheet) : wb.worksheets[0];
  if (!ws) throw new Error("planilha não encontrada");
  const header: string[] = [];
  ws.getRow(cfg.headerRow).eachCell({ includeEmpty: true }, (c, i) => (header[i] = cleanText(String(c.text ?? ""))));
  const out: Record<string, string>[] = [];
  ws.eachRow((row, n) => {
    if (n <= cfg.headerRow) return;
    const rec: Record<string, string> = {};
    row.eachCell({ includeEmpty: true }, (c, i) => {
      if (header[i]) rec[header[i]] = cleanText(String(c.text ?? ""));
    });
    if (Object.values(rec).some(Boolean)) out.push(rec);
  });
  return out;
}

function applyTransform(v: string | null, t: z.infer<typeof transformSchema>): string | null {
  if (v === null) return null;
  switch (t.op) {
    case "trim": return v.trim();
    case "upper": return v.toUpperCase();
    case "lower": return v.toLowerCase();
    case "replace": return v.split(t.from).join(t.to);
    case "map": return t.values[v] ?? v;
    case "split": return v.split(t.separator)[t.index] ?? null;
  }
}
