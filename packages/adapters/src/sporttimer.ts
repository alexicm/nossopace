import { cleanText, sha256, slugify } from "@trb/shared";
import type { MappedRecord } from "@trb/integrity-engine";
import type {
  DiscoveryResult,
  ExtractionContext,
  ExtractionPage,
  ExtractionPartition,
  RaceSourceAdapter,
  SourceInput,
} from "@trb/extraction-engine";
import { pdfLines, type PdfLine } from "./pdf-text";

/**
 * Adapter Sport Timer (PDF público por distância).
 *
 * Fonte: https://sporttimer.com.br/site/resultados_st.php (lista de PDFs).
 * Política (29/11/2026): sem robots.txt e sem termos restritivos; coleta em ritmo baixo.
 *
 * Estrutura conhecida do PDF (v1):
 *   - cabeçalho: nome do evento, "Corrida de Rua", cidade/UF;
 *   - seções: "GERAL MASCULINA - 42K", "F -25a29 42K", "M - 42K PCD"...;
 *   - colunas: Col. | Atleta(s) | Cidade | Nr. | Voltas | Tempo | ++ | Geral | G. Sexo Vel/Pace | Equipe / Patrocinio
 * O mesmo atleta aparece na seção GERAL (top 5) e na seção da categoria: fundimos por número de peito.
 * A coluna "Tempo" não declara se é bruto ou líquido -> reportedTime.
 */
const LISTING_URL = "https://sporttimer.com.br/site/resultados_st.php";
const PDF_URL_RE = /^https:\/\/(www\.)?sporttimer\.com\.br\/site\/arquivos\/resultados\/[\w.-]+\.pdf$/i;

const HEADER_LABELS = ["Col.", "Atleta(s)", "Cidade", "Nr.", "Voltas", "Tempo", "++", "Geral", "G. Sexo Vel/Pace", "Equipe / Patrocinio"];
export const SPORTTIMER_SCHEMA_V1 = sha256(HEADER_LABELS.join("|")).slice(0, 16);

/** Faixas de x (pontos PDF) de cada coluna no layout v1. */
const COLUMNS: Array<[key: string, min: number, max: number]> = [
  ["col", 0, 56],
  ["name", 56, 270],
  ["city", 270, 395],
  ["bib", 395, 420],
  ["laps", 420, 455],
  ["time", 455, 490],
  ["gap", 490, 528],
  ["overall", 528, 556],
  ["genderRank", 556, 600],
  ["pace", 600, 625],
  ["team", 625, 2000],
];

interface ListingEntry {
  url: string;
  date: string; // YYYY-MM-DD
  title: string;
}

export class SportTimerPdfAdapter implements RaceSourceAdapter {
  readonly id = "sporttimer-pdf";
  readonly version = "1.0.0";
  readonly sourceId = "sporttimer";
  readonly strategy = "pdf" as const;
  readonly expectedSchemaFingerprint = SPORTTIMER_SCHEMA_V1;
  private pdfCache = new Map<string, Uint8Array>();

  detect(input: SourceInput): boolean {
    return !!input.url && PDF_URL_RE.test(input.url);
  }

  async discover(ctx: ExtractionContext): Promise<DiscoveryResult> {
    const url = ctx.input.url;
    if (!url || !PDF_URL_RE.test(url)) throw new Error("URL de PDF da Sport Timer inválida");
    const listing = parseListing((await ctx.fetch(LISTING_URL)).text());
    const entry = listing.find((e) => e.url.toLowerCase() === url.toLowerCase());
    if (!entry) throw new Error("PDF não encontrado na lista pública de resultados da Sport Timer");

    const base = stripDistancePrefix(entry.title);
    // Mesmo evento = mesmo título-base e mesma data (Sport Timer publica um PDF por distância).
    const siblings = listing.filter((e) => e.date === entry.date && stripDistancePrefix(e.title).toLowerCase() === base.toLowerCase());
    const files = siblings.length ? siblings : [entry];

    const edition = /(\d{1,3})\s*[ªº°]/.exec(base);
    const eventName = cleanText(base.replace(/^\d{1,3}\s*[ªº°]\s*/, ""));
    const { city, state } = guessCity(eventName);
    const partitions: ExtractionPartition[] = files.map((f) => {
      const d = /^(\d{1,3})\s*K\b/i.exec(f.title)?.[1];
      const label = d ? `${d}K` : "UNICA";
      return { key: `pdf:${f.url.split("/").pop()}`, distanceKey: label, distanceLabel: label, url: f.url };
    });

    return {
      event: {
        eventKey: slugify(eventName),
        eventName,
        editionKey: entry.date.slice(0, 4),
        year: Number(entry.date.slice(0, 4)),
        editionNumber: edition ? Number(edition[1]) : null,
        eventDate: entry.date,
        city,
        state,
        timingCompany: "Sport Timer",
        resultsUrl: LISTING_URL,
      },
      partitions,
      notes: [`${files.length} PDF(s) do mesmo evento encontrados na lista pública.`],
    };
  }

  async extractPage(ctx: ExtractionContext, partition: ExtractionPartition, cursor: string | null): Promise<ExtractionPage> {
    if (cursor !== null) throw new Error("PDF não tem paginação: cursor inesperado");
    const url = partition.url!;
    let bytes = this.pdfCache.get(url);
    if (!bytes) {
      const res = await ctx.fetch(url);
      if (!(res.contentType ?? "").includes("pdf") && !looksLikePdf(res.body)) throw new Error(`resposta não é PDF (${res.contentType})`);
      bytes = res.body;
      this.pdfCache.set(url, bytes);
    }
    const parsed = parseSportTimerPdf(await pdfLines(bytes));
    const records: Record<string, unknown>[] = parsed.records.map((r) => ({ ...r, distance: partition.distanceKey }));
    const maxOverall = Math.max(0, ...records.map((r) => Number(r.overall) || 0));
    return {
      records,
      rawDocument: { url, contentType: "application/pdf", bytes, inlineText: null },
      nextCursor: null,
      // A fonte não anuncia total; a maior posição geral é o total de concluintes classificados.
      expectedTotal: maxOverall || null,
      schemaFingerprint: parsed.schemaFingerprint,
    };
  }

  mapRecord(r: Record<string, unknown>, partition: ExtractionPartition): MappedRecord {
    const s = (k: string) => (r[k] == null ? null : String(r[k]));
    const [city, state] = splitCity(s("city"));
    return {
      athleteName: s("name"),
      bibNumber: s("bib"),
      category: s("category"),
      distanceLabel: partition.distanceLabel,
      reportedTime: s("time"),
      overallRank: s("overall"),
      genderRank: s("genderRank"),
      categoryRank: s("categoryRank"),
      teamName: s("team"),
      city,
      state,
      pace: s("pace"),
    };
  }
}

export function parseSportTimerPdf(lines: PdfLine[]): { records: Record<string, unknown>[]; schemaFingerprint: string; sections: string[] } {
  let section: string | null = null;
  let header: string[] | null = null;
  const sections: string[] = [];
  const byBib = new Map<string, Record<string, unknown>>();
  const noBib: Record<string, unknown>[] = [];

  for (const line of lines) {
    const first = line.items[0]!;
    if (first.s === "Col.") {
      header ??= line.items.map((i) => i.s);
      continue;
    }
    if (first.x < 45 && !/^\d+$/.test(first.s)) {
      section = cleanText(line.items.map((i) => i.s).join(" "));
      sections.push(section);
      continue;
    }
    if (!section || !/^\d+$/.test(first.s) || first.x > 56) continue;

    const row: Record<string, string> = {};
    for (const it of line.items) {
      const col = COLUMNS.find(([, min, max]) => it.x >= min && it.x < max)?.[0];
      if (!col) continue;
      row[col] = row[col] ? `${row[col]} ${it.s}` : it.s;
    }
    if (!row.name) continue;
    const isGeneral = /^geral\b/i.test(section);
    const rec: Record<string, unknown> = {
      name: row.name,
      city: row.city ?? null,
      bib: row.bib ?? null,
      laps: row.laps ?? null,
      time: row.time ?? null,
      gap: row.gap ?? null,
      overall: row.overall ?? null,
      genderRank: row.genderRank ?? null,
      pace: row.pace ?? null,
      team: row.team ?? null,
      sections: [section],
      category: section,
      categoryRank: isGeneral ? null : row.col,
      generalRank: isGeneral ? row.col : null,
    };
    if (!rec.bib) {
      noBib.push(rec);
      continue;
    }
    const prev = byBib.get(String(rec.bib));
    if (!prev) {
      byBib.set(String(rec.bib), rec);
      continue;
    }
    // Fusão GERAL + categoria: a categoria específica prevalece; seções ficam registradas.
    const specific = isGeneral ? prev : rec;
    const general = isGeneral ? rec : prev;
    byBib.set(String(rec.bib), {
      ...general,
      ...specific,
      sections: [...(prev.sections as string[]), section],
      generalRank: general.generalRank ?? specific.generalRank ?? null,
      conflict: prev.time !== rec.time || prev.name !== rec.name ? { a: prev, b: rec } : undefined,
    });
  }
  return {
    records: [...byBib.values(), ...noBib],
    schemaFingerprint: header ? sha256(header.join("|")).slice(0, 16) : "sem-cabecalho",
    sections,
  };
}

export function parseListing(html: string): ListingEntry[] {
  const out: ListingEntry[] = [];
  const re = /<a[^>]+href="([^"]+\.pdf)"[^>]*>([\s\S]*?)<\/a>/gi;
  for (const m of html.matchAll(re)) {
    const text = cleanText(decodeEntities(m[2]!.replace(/<[^>]+>/g, " ")));
    const dm = /^(\d{2})\/(\d{2})\/(\d{4})\s*-\s*(.+)$/.exec(text);
    if (!dm) continue;
    out.push({ url: new URL(m[1]!, LISTING_URL).href, date: `${dm[3]}-${dm[2]}-${dm[1]}`, title: dm[4]!.trim() });
  }
  return out;
}

function stripDistancePrefix(title: string): string {
  return cleanText(title.replace(/^\d{1,3}\s*K\s*-\s*/i, ""));
}

function guessCity(name: string): { city: string | null; state: string | null } {
  const m = /-\s*([A-Za-zÀ-ú ]+?)(?:\s+([A-Z]{2}))?\s*$/.exec(name);
  return { city: m ? cleanText(m[1]) : null, state: m?.[2] ?? null };
}

function splitCity(v: string | null): [string | null, string | null] {
  if (!v) return [null, null];
  const m = /^(.*?)\s*-\s*([A-Z]{2})$/.exec(v.trim());
  if (m) return [m[1]?.trim() || null, m[2]!];
  return [/^[-\s]*$/.test(v) ? null : v, null];
}

function looksLikePdf(b: Uint8Array) {
  return b[0] === 0x25 && b[1] === 0x50 && b[2] === 0x44 && b[3] === 0x46;
}

function decodeEntities(s: string): string {
  return s
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d)))
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#039;|&apos;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&nbsp;/g, " ");
}
