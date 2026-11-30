import "server-only";
import QRCode from "qrcode";
import { redirect } from "next/navigation";
import { BRAND } from "@/config/brand";
import { currentProfile } from "@/lib/server/auth";
import { db } from "@/lib/server/db";
import { loadIdentity } from "@/features/onboarding/service";
import type { CardData } from "@/features/identity/IdentityCard";

/** Carrega o atleta logado com identidade emitida; senão manda para o cadastro. */
export async function requireAthlete() {
  const p = await currentProfile();
  if (!p) redirect("/entrar");
  if (p.status !== "ACTIVE" || !p.athlete_id) redirect("/cadastro");
  const id = (await loadIdentity(p.athlete_id))!;
  const d = await db();
  const [pref] = await d.query<{ public_profile: boolean; show_photo: boolean; show_city: boolean; indexable: boolean; marketing_opt_in: boolean }>(`select * from privacy_preferences where athlete_id = $1`, [p.athlete_id]);
  const [sport] = await d.query<{ distances: string[]; experience_level: string | null; goals: string[]; club_name: string | null }>(`select * from athlete_sports_profiles where athlete_id = $1`, [p.athlete_id]);
  return { profile: p, identity: id, prefs: pref!, sport: sport ?? null };
}

export async function cardDataFor(id: Awaited<ReturnType<typeof requireAthlete>>["identity"], opts: { owner: boolean; showCity: boolean; showPhoto: boolean }): Promise<CardData> {
  const qrSvg = await QRCode.toString(`${BRAND.domain}/verificar/${id.verificationToken}`, { type: "svg", margin: 0, color: { dark: "#FFFFFF", light: "#000000" } });
  return {
    name: id.name,
    place: opts.showCity && id.city ? `${id.city} · ${id.uf}` : null,
    registrationNumber: id.registrationNumber,
    issuedAt: new Date(id.issuedAt).toLocaleDateString("pt-BR"),
    entryYear: id.entryYear,
    founderNumber: id.founderNumber,
    status: "ATIVA",
    photoUrl: id.hasPhoto && (opts.owner || opts.showPhoto) ? `/api/photo/${id.athleteId}` : null,
    qrSvg,
  };
}
