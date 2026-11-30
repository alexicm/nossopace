import { NextResponse } from "next/server";
import { lookupCep } from "@/lib/server/cep";
import { rateLimit } from "@/lib/server/rate-limit";
import { track } from "@/lib/server/analytics";

export async function GET(req: Request, { params }: { params: Promise<{ cep: string }> }) {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0] ?? "local";
  if (!(await rateLimit("cep", ip, 60, 600))) return NextResponse.json({ error: "RATE_LIMIT" }, { status: 429 });
  const r = await lookupCep((await params).cep);
  if (!r.ok) return NextResponse.json({ error: r.error }, { status: r.error === "UNAVAILABLE" ? 503 : r.error === "INVALID" ? 400 : 404 });
  await track("cep_lookup_completed", { uf: r.territory.uf, region: r.territory.region });
  // Só território: cidade, UF, região, código IBGE. Nada de logradouro.
  const { cepPrefix: _omit, ...territory } = r.territory;
  return NextResponse.json(territory, { headers: { "cache-control": "private, max-age=3600" } });
}
