import { NextResponse } from "next/server";
import { track } from "@/lib/server/analytics";

const ALLOWED = new Set(["landing_viewed", "hero_cta_clicked", "manifesto_viewed", "cep_lookup_started", "registration_abandoned", "ranking_viewed", "events_viewed", "identity_shared", "ranking_search"]);

export async function POST(req: Request) {
  const body = (await req.json().catch(() => ({}))) as { name?: string; props?: Record<string, string | number | boolean> };
  if (!body.name || !ALLOWED.has(body.name)) return NextResponse.json({ ok: false }, { status: 400 });
  await track(body.name, Object.fromEntries(Object.entries(body.props ?? {}).slice(0, 8)));
  return NextResponse.json({ ok: true });
}
