import { NextResponse } from "next/server";
import { currentProfile } from "@/lib/server/auth";
import { db } from "@/lib/server/db";
import { putPrivate, sniff } from "@/lib/server/storage";
import { rateLimit } from "@/lib/server/rate-limit";

/** Upload para o arquivo esportivo privado (PDF, JPG, PNG, WebP · até 10 MB). */
export async function POST(req: Request) {
  const p = await currentProfile();
  if (!p?.athlete_id) return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
  if (!(await rateLimit("doc-upload", p.id, 60, 3600))) return NextResponse.json({ error: "RATE_LIMIT" }, { status: 429 });
  const form = await req.formData();
  const file = form.get("file");
  const folder = String(form.get("folder") ?? "outros");
  if (!(file instanceof File)) return NextResponse.json({ error: "NO_FILE" }, { status: 400 });
  if (file.size > 10 * 1024 * 1024) return NextResponse.json({ error: "TOO_LARGE" }, { status: 413 });
  const buf = Buffer.from(await file.arrayBuffer());
  const kind = sniff(buf, ["application/pdf", "image/jpeg", "image/png", "image/webp"]);
  if (!kind) return NextResponse.json({ error: "INVALID_TYPE" }, { status: 415 });
  const d = await db();
  const [f] = await d.query<{ id: string }>(`select id from document_folders where athlete_id = $1 and slug = $2`, [p.athlete_id, folder]);
  if (!f) return NextResponse.json({ error: "FOLDER" }, { status: 400 });
  const { path, sha256 } = await putPrivate(p.athlete_id, buf, kind.ext);
  const name = (file.name || `documento.${kind.ext}`).replace(/[^\p{L}\p{N} ._()-]/gu, "").slice(0, 120) || `documento.${kind.ext}`;
  const [doc] = await d.query(`insert into athlete_documents (athlete_id, folder_id, name, storage_path, mime, byte_size, sha256) values ($1,$2,$3,$4,$5,$6,$7) returning id, name, mime, byte_size, created_at`,
    [p.athlete_id, f.id, name, path, kind.mime, buf.byteLength, sha256]);
  return NextResponse.json(doc);
}
