import { NextResponse, type NextRequest } from "next/server";
import { ADMIN_DEMO_COOKIE, adminDemoToken } from "@/features/admin/access";
import { DEMO_ENABLED } from "@/lib/server/demo";

/** Entra no painel de EXEMPLO (só leitura, dados simulados). */
export async function GET(req: NextRequest) {
  if (!DEMO_ENABLED) return new NextResponse(null, { status: 404 });
  const res = NextResponse.redirect(new URL("/admin", req.url));
  res.cookies.set(ADMIN_DEMO_COOKIE, adminDemoToken(), { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: 4 * 3600 });
  return res;
}
