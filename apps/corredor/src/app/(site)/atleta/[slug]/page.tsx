import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { db } from "@/lib/server/db";
import { IdentityCard } from "@/features/identity/IdentityCard";

export const dynamic = "force-dynamic";

async function load(slug: string) {
  if (!/^[a-z0-9-]{3,100}$/.test(slug)) return null;
  const [r] = await (await db()).query<Record<string, unknown>>(
    `select a.id, a.display_name, a.slug, i.registration_number, i.entry_year, i.founder_number, l.city, l.uf, pp.show_city, pp.show_photo, pp.indexable,
            sp.distances, sp.club_name, exists(select 1 from athlete_photos ph where ph.athlete_id = a.id and ph.is_current) has_photo
       from athletes a join athlete_identities i on i.athlete_id = a.id join privacy_preferences pp on pp.athlete_id = a.id
       left join athlete_locations l on l.athlete_id = a.id left join athlete_sports_profiles sp on sp.athlete_id = a.id
      where a.slug = $1 and pp.public_profile and i.status = 'ACTIVE'`, [slug]);
  return r ?? null;
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const r = await load((await params).slug);
  if (!r) return { title: "Atleta", robots: { index: false } };
  return { title: String(r.display_name), robots: { index: !!r.indexable, follow: !!r.indexable }, alternates: { canonical: `/atleta/${r.slug}` } };
}

/** Perfil público: só existe se o atleta ativou; mostra apenas o autorizado. */
export default async function Atleta({ params }: { params: Promise<{ slug: string }> }) {
  const r = await load((await params).slug);
  if (!r) notFound();
  const place = r.show_city && r.city ? `${r.city} · ${r.uf}` : null;
  return (
    <div className="grid-ed gap-y-10 pb-24 pt-[calc(var(--header-h)+48px)]">
      <div className="col-span-full lg:col-span-6">
        <p className="t-label text-mute">perfil esportivo</p>
        <h1 className="t-display mt-4">{String(r.display_name).toLowerCase()}.</h1>
        <p className="t-lead mt-4">{place ?? "Brasil"}{r.club_name ? ` · ${r.club_name}` : ""}</p>
        <dl className="mt-10 grid grid-cols-2 gap-6 border-t-2 border-black pt-4">
          <div><dt className="t-label text-mute">registro</dt><dd className="t-num mt-1 text-2xl font-black">{String(r.registration_number)}</dd></div>
          <div><dt className="t-label text-mute">desde</dt><dd className="mt-1 text-2xl font-black">{String(r.entry_year)}</dd></div>
          <div className="col-span-2"><dt className="t-label text-mute">distâncias</dt><dd className="mt-1 font-bold">{(r.distances as string[] | null)?.join(" · ") || "—"}</dd></div>
        </dl>
        <p className="mt-10 border border-dashed border-black/30 p-6 font-serif text-black/60">Resultados e recordes pessoais aparecem aqui quando forem reivindicados e validados.</p>
      </div>
      <div className="col-span-full lg:col-span-5 lg:col-start-8">
        <IdentityCard data={{ name: String(r.display_name), place, registrationNumber: String(r.registration_number), issuedAt: null, entryYear: Number(r.entry_year), founderNumber: (r.founder_number as number) ?? null, status: "ATIVA", photoUrl: r.has_photo && r.show_photo ? `/api/photo/${r.id}` : null, qrSvg: null }} />
      </div>
    </div>
  );
}
