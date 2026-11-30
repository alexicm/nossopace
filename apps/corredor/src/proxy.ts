import { NextResponse, type NextRequest } from "next/server";
import { GATE_COOKIE, gateEnabled, gateToken, sameToken } from "@/lib/gate";

/** Portão do site: com SITE_PASSWORD definida, tudo exige a senha (menos a própria página de acesso). */
export async function proxy(req: NextRequest) {
  if (!gateEnabled()) return NextResponse.next();
  const { pathname } = req.nextUrl;
  if (pathname === "/acesso" || pathname.startsWith("/_next/") || pathname === "/favicon.ico" || pathname === "/robots.txt") return NextResponse.next();
  const token = req.cookies.get(GATE_COOKIE)?.value ?? "";
  if (token && sameToken(token, await gateToken(process.env.SITE_PASSWORD!))) {
    const res = NextResponse.next();
    res.headers.set("X-Robots-Tag", "noindex, nofollow");
    return res;
  }
  if (pathname.startsWith("/api/")) return NextResponse.json({ error: "LOCKED" }, { status: 401 });
  const url = req.nextUrl.clone();
  url.pathname = "/acesso";
  url.search = pathname === "/" ? "" : `?volta=${encodeURIComponent(pathname + req.nextUrl.search)}`;
  return NextResponse.redirect(url);
}

export const config = { matcher: ["/((?!_next/static|_next/image|images/|brand/|fonts/).*)"] };
