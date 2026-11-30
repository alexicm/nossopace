/** Extração de texto posicionado de PDFs (pdf.js via unpdf), agrupado em linhas. */
export interface PdfItem {
  s: string;
  x: number;
  y: number;
}
export interface PdfLine {
  page: number;
  y: number;
  items: PdfItem[];
}

export async function pdfLines(bytes: Uint8Array, opts: { maxPages?: number; yTolerance?: number } = {}): Promise<PdfLine[]> {
  const { getDocumentProxy } = await import("unpdf");
  // pdf.js pode transferir o buffer; passamos uma cópia para preservar o Bronze.
  const pdf = await getDocumentProxy(new Uint8Array(bytes));
  const maxPages = Math.min(pdf.numPages, opts.maxPages ?? 500);
  const tol = opts.yTolerance ?? 2;
  const out: PdfLine[] = [];
  for (let p = 1; p <= maxPages; p++) {
    const page = await pdf.getPage(p);
    const tc = await page.getTextContent();
    const lines: PdfLine[] = [];
    for (const raw of tc.items as Array<{ str?: string; transform?: number[] }>) {
      const s = raw.str?.trim();
      if (!s || !raw.transform) continue;
      const it = { s, x: Math.round(raw.transform[4]!), y: Math.round(raw.transform[5]!) };
      const line = lines.find((l) => Math.abs(l.y - it.y) <= tol);
      if (line) line.items.push(it);
      else lines.push({ page: p, y: it.y, items: [it] });
    }
    for (const l of lines) l.items.sort((a, b) => a.x - b.x);
    lines.sort((a, b) => b.y - a.y);
    out.push(...lines);
  }
  await (pdf as { destroy?: () => Promise<void> }).destroy?.();
  return out;
}
