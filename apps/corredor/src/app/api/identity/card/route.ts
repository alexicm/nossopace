import { NextResponse } from "next/server";
import { PDFDocument } from "pdf-lib";
import { currentProfile } from "@/lib/server/auth";
import { loadIdentity } from "@/features/onboarding/service";
import { renderCard } from "@/features/identity/card-image";
import { track } from "@/lib/server/analytics";

/** Download da carteirinha do PRÓPRIO atleta: ?format=png|pdf&variant=card|social */
export async function GET(req: Request) {
  const p = await currentProfile();
  if (!p?.athlete_id) return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
  const id = await loadIdentity(p.athlete_id);
  if (!id) return NextResponse.json({ error: "NOT_ISSUED" }, { status: 404 });
  const url = new URL(req.url);
  const variant = url.searchParams.get("variant") === "social" ? "social" : "card";
  const format = url.searchParams.get("format") === "pdf" ? "pdf" : "png";
  const png = Buffer.from(await (await renderCard(id, variant)).arrayBuffer());
  await track(variant === "social" ? "identity_shared" : "identity_downloaded", { format });
  const filename = `identidade-${id.registrationNumber}${variant === "social" ? "-social" : ""}`;
  if (format === "png") {
    return new NextResponse(new Uint8Array(png), { headers: { "content-type": "image/png", "content-disposition": `${url.searchParams.has("inline") ? "inline" : "attachment"}; filename="${filename}.png"`, "cache-control": "private, no-store" } });
  }
  const pdf = await PDFDocument.create();
  pdf.setTitle(`Identidade esportiva ${id.registrationNumber}`);
  const img = await pdf.embedPng(png);
  const page = pdf.addPage([img.width * 0.5, img.height * 0.5]);
  page.drawImage(img, { x: 0, y: 0, width: img.width * 0.5, height: img.height * 0.5 });
  return new NextResponse(new Uint8Array(await pdf.save()), { headers: { "content-type": "application/pdf", "content-disposition": `attachment; filename="${filename}.pdf"`, "cache-control": "private, no-store" } });
}
