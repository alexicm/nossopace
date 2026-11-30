import { NextResponse, type NextRequest } from "next/server";
import { DEMO_COOKIE, DEMO_ENABLED, demoToken, ensureDemoProfile, newDemoId } from "@/lib/server/demo";
import { rateLimit } from "@/lib/server/rate-limit";

/** Entra num perfil de demonstração novo (dados simulados). Um por visitante; expira em 1 dia. */
export async function GET(req: NextRequest) {
  if (!DEMO_ENABLED) return new NextResponse(null, { status: 404 });
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  if (!(await rateLimit("demo-ip", ip, 15, 3600))) return NextResponse.redirect(new URL("/entrar", req.url));
  const id = newDemoId();
  await ensureDemoProfile(id);
  const res = NextResponse.redirect(new URL("/minha-conta", req.url));
  res.cookies.set(DEMO_COOKIE, demoToken(id), { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: 86400 });
  return res;
}
