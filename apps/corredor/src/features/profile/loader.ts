import "server-only";
import { db } from "@/lib/server/db";
import { requireAthlete } from "./data";
import { bestMarks, computeBadges } from "@/features/results/badges";
import { myClaims, validatedResults } from "@/features/results/service";

/** Tudo que o perfil precisa, numa carga: identidade, resultados validados, pedidos, carimbos e marcas. */
export async function loadProfile() {
  const base = await requireAthlete();
  const { identity } = base;
  const [validated, claims, docs] = await Promise.all([
    validatedResults(identity.athleteId),
    myClaims(identity.athleteId),
    (await db()).query<{ id: string; name: string }>(`select id, name from athlete_documents where athlete_id = $1 and deleted_at is null order by created_at desc`, [identity.athleteId]),
  ]);
  const badges = computeBadges(validated, { founderNumber: identity.founderNumber });
  const marks = bestMarks(validated);
  const stats = {
    validated: claims.filter((c) => c.status === "APPROVED").length,
    pending: claims.filter((c) => c.status === "PENDING" || c.status === "EVIDENCE_REQUESTED").length,
    stamps: badges.filter((b) => b.unlocked).length,
    stampsTotal: badges.length,
    documents: docs.length,
  };
  return { ...base, validated, claims, docs, badges, marks, stats };
}
