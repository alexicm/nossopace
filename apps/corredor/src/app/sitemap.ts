import type { MetadataRoute } from "next";
import { BRAND } from "@/config/brand";
import { db } from "@/lib/server/db";

export const dynamic = "force-dynamic";

/** Só páginas com valor: institucionais + perfis que o atleta tornou públicos E indexáveis. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = ["", "/ranking", "/eventos", "/assessorias", "/empresas", "/movimento", "/privacidade", "/termos"].map((p) => ({ url: `${BRAND.domain}${p}`, changeFrequency: "weekly" as const }));
  const athletes = await (await db()).query<{ slug: string }>(`select a.slug from athletes a join privacy_preferences pp on pp.athlete_id = a.id where pp.public_profile and pp.indexable and a.slug is not null limit 45000`);
  return [...base, ...athletes.map((a) => ({ url: `${BRAND.domain}/atleta/${a.slug}`, changeFrequency: "monthly" as const }))];
}
