import { NextResponse } from "next/server";
import { currentProfile } from "@/lib/server/auth";
import { db } from "@/lib/server/db";
import { getPrivate } from "@/lib/server/storage";

/** Foto: o próprio atleta sempre vê; terceiros só se o atleta tornou a foto pública. */
export async function GET(_: Request, { params }: { params: Promise<{ athleteId: string }> }) {
  const { athleteId } = await params;
  if (!/^[0-9a-f-]{36}$/.test(athleteId)) return new NextResponse(null, { status: 404 });
  const me = await currentProfile(); // antes da consulta: recria o perfil de demonstração nesta instância, se for o caso
  const d = await db();
  const [ph] = await d.query<{ storage_path: string; mime: string; show_photo: boolean | null; public_profile: boolean | null}>(
    `select ph.storage_path, ph.mime, pp.show_photo, pp.public_profile from athlete_photos ph left join privacy_preferences pp on pp.athlete_id = ph.athlete_id where ph.athlete_id = $1 and ph.is_current`, [athleteId]);
  if (!ph) return new NextResponse(null, { status: 404 });
  const owner = me?.athlete_id === athleteId;
  if (!owner && !(ph.show_photo && ph.public_profile)) return new NextResponse(null, { status: 404 });
  const buf = await getPrivate(ph.storage_path);
  return new NextResponse(new Uint8Array(buf), { headers: { "content-type": ph.mime, "cache-control": owner ? "private, no-store" : "public, max-age=300", "x-content-type-options": "nosniff" } });
}
