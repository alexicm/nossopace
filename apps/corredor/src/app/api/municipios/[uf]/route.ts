import { NextResponse } from "next/server";
import { municipalities } from "@/lib/server/cep";

export async function GET(_: Request, { params }: { params: Promise<{ uf: string }> }) {
  const list = await municipalities((await params).uf);
  if (!list.length) return NextResponse.json({ error: "UNAVAILABLE" }, { status: 503 });
  return NextResponse.json(list, { headers: { "cache-control": "public, max-age=86400" } });
}
