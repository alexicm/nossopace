import { NextResponse, type NextRequest } from "next/server";
import { ADMIN_DEMO_COOKIE } from "@/features/admin/access";
import { signOut } from "@/lib/server/auth";

/** Sai do painel (sessão de equipe ou painel de exemplo). */
export async function GET(req: NextRequest) {
  await signOut();
  const res = NextResponse.redirect(new URL("/", req.url));
  res.cookies.delete(ADMIN_DEMO_COOKIE);
  return res;
}
