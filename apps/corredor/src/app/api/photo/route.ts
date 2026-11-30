import { NextResponse } from "next/server";
import { currentProfile } from "@/lib/server/auth";
import { db } from "@/lib/server/db";
import { putPrivate, sniff } from "@/lib/server/storage";
import { rateLimit } from "@/lib/server/rate-limit";
import { track } from "@/lib/server/analytics";

/** Recebe a foto JÁ recortada no navegador (quadrada, JPEG/PNG/WebP, até 5 MB). */
export async function POST(req: Request) {
  const p = await currentProfile();
  if (!p?.athlete_id) return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
  if (!(await rateLimit("photo", p.id, 20, 3600))) return NextResponse.json({ error: "RATE_LIMIT" }, { status: 429 });
  const form = await req.formData();
  const file = form.get("photo");
  if (!(file instanceof File)) return NextResponse.json({ error: "NO_FILE" }, { status: 400 });
  if (file.size > 5 * 1024 * 1024) return NextResponse.json({ error: "TOO_LARGE" }, { status: 413 });
  const buf = Buffer.from(await file.arrayBuffer());
  const kind = sniff(buf, ["image/jpeg", "image/png", "image/webp"]);
  if (!kind) return NextResponse.json({ error: "INVALID_TYPE" }, { status: 415 });
  const { path } = await putPrivate(p.athlete_id, buf, kind.ext);
  const d = await db();
  await d.transaction(async (tx) => {
    await tx.query(`update athlete_photos set is_current = false where athlete_id = $1 and is_current`, [p.athlete_id]);
    await tx.query(`insert into athlete_photos (athlete_id, storage_path, mime) values ($1,$2,$3)`, [p.athlete_id, path, kind.mime]);
    await tx.query(`update profiles set onboarding_step = greatest(onboarding_step, 5) where id = $1`, [p.id]);
  });
  await track("photo_uploaded", {});
  return NextResponse.json({ ok: true });
}
