import { NextResponse } from "next/server";
import { z } from "zod";
import { currentProfile } from "@/lib/server/auth";
import { db } from "@/lib/server/db";
import { getPrivate } from "@/lib/server/storage";

async function owned(id: string) {
  const p = await currentProfile();
  if (!p?.athlete_id || !/^[0-9a-f-]{36}$/.test(id)) return null;
  const [doc] = await (await db()).query<{ id: string; storage_path: string; mime: string; name: string }>(
    `select id, storage_path, mime, name from athlete_documents where id = $1 and athlete_id = $2 and deleted_at is null`, [id, p.athlete_id]);
  return doc ? { p, doc } : null;
}

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const o = await owned((await params).id);
  if (!o) return new NextResponse(null, { status: 404 });
  const inline = new URL(req.url).searchParams.has("preview");
  return new NextResponse(new Uint8Array(await getPrivate(o.doc.storage_path)), {
    headers: {
      "content-type": o.doc.mime,
      "content-disposition": `${inline ? "inline" : "attachment"}; filename*=UTF-8''${encodeURIComponent(o.doc.name)}`,
      "cache-control": "private, no-store",
      "x-content-type-options": "nosniff",
      "content-security-policy": "default-src 'none'; img-src 'self'; style-src 'unsafe-inline'; sandbox",
    },
  });
}

const patch = z.object({ name: z.string().trim().min(1).max(120).optional(), folder: z.string().max(40).optional(), issuedAt: z.string().date().nullable().optional(), validUntil: z.string().date().nullable().optional() });

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const o = await owned((await params).id);
  if (!o) return new NextResponse(null, { status: 404 });
  const body = patch.safeParse(await req.json());
  if (!body.success) return NextResponse.json({ error: "INVALID" }, { status: 400 });
  const d = await db();
  if (body.data.name) await d.query(`update athlete_documents set name = $2 where id = $1`, [o.doc.id, body.data.name]);
  if (body.data.folder) {
    const [f] = await d.query<{ id: string }>(`select id from document_folders where athlete_id = $1 and slug = $2`, [o.p.athlete_id, body.data.folder]);
    if (!f) return NextResponse.json({ error: "FOLDER" }, { status: 400 });
    await d.query(`update athlete_documents set folder_id = $2 where id = $1`, [o.doc.id, f.id]);
  }
  if (body.data.issuedAt !== undefined) await d.query(`update athlete_documents set issued_at = $2 where id = $1`, [o.doc.id, body.data.issuedAt]);
  if (body.data.validUntil !== undefined) await d.query(`update athlete_documents set valid_until = $2 where id = $1`, [o.doc.id, body.data.validUntil]);
  return NextResponse.json({ ok: true });
}

export async function DELETE(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const o = await owned((await params).id);
  if (!o) return new NextResponse(null, { status: 404 });
  // Exclusão lógica imediata; o arquivo físico é removido pela rotina de retenção (30 dias, permite recuperação).
  await (await db()).query(`update athlete_documents set deleted_at = now() where id = $1`, [o.doc.id]);
  return NextResponse.json({ ok: true });
}
