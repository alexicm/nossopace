import { NextResponse } from "next/server";
import { currentStaff } from "@/features/admin/access";
import { audit } from "@/features/admin/audit";
import { can } from "@/features/admin/roles";
import { markProof } from "@/features/marks/service";
import { getPrivate } from "@/lib/server/storage";

/** Comprovante que o corredor ANEXOU à marca (só esse documento, só para quem confere marcas). Cada visualização é registrada. */
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const staff = await currentStaff();
  if (!staff || staff.demo || !can(staff.role, "marks.review")) return new NextResponse(null, { status: 404 });
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) return new NextResponse(null, { status: 404 });
  const proof = await markProof(id);
  if (!proof) return new NextResponse(null, { status: 404 });
  await audit(staff, "mark.proof_view", { type: "reported_mark", id });
  const buf = await getPrivate(proof.storage_path);
  return new NextResponse(new Uint8Array(buf), { headers: { "content-type": proof.mime, "content-disposition": `inline; filename="comprovante"`, "cache-control": "private, no-store", "x-content-type-options": "nosniff" } });
}
