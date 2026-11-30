import type { Metadata } from "next";
import Link from "next/link";
import { db } from "@/lib/server/db";
import { rateLimit } from "@/lib/server/rate-limit";
import { headers } from "next/headers";
import { BRAND } from "@/config/brand";
import { Logo } from "@/components/ui/Logo";

export const metadata: Metadata = { title: "Verificar identidade esportiva", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

/** Verificação do QR: confirma autenticidade e mostra SÓ dados públicos autorizados. */
export default async function Verificar({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const ip = (await headers()).get("x-forwarded-for") ?? "local";
  const allowed = await rateLimit("verify", ip, 30, 600);
  const valid = allowed && /^[A-Za-z0-9_-]{20,64}$/.test(token);
  const [r] = valid
    ? await (await db()).query<Record<string, unknown>>(
        `select a.id, a.display_name, i.registration_number, i.status, i.issued_at::text issued_at, i.founder_number, l.city, l.uf, pp.show_city, pp.show_photo, pp.public_profile, a.slug,
                exists(select 1 from athlete_photos ph where ph.athlete_id = a.id and ph.is_current) has_photo
           from athlete_identities i join athletes a on a.id = i.athlete_id left join athlete_locations l on l.athlete_id = a.id
           left join privacy_preferences pp on pp.athlete_id = a.id where i.verification_token = $1`, [token])
    : [];
  const ok = r && r.status === "ACTIVE";
  return (
    <main className="grid min-h-[100svh] place-items-center bg-black px-[var(--margin)] py-16 text-white">
      <div className="w-full max-w-lg">
        <Logo tone="light" className="text-[22px]" />
        <p className={`t-label mt-10 inline-block px-2 py-1 ${ok ? "bg-acid text-black" : "bg-pink text-black"}`}>{ok ? "pace id autêntico" : !allowed ? "muitas consultas" : "não encontrada ou revogada"}</p>
        {ok ? (
          <>
            {r.has_photo && r.show_photo && r.public_profile ? <img src={`/api/photo/${r.id}`} alt="" className="mt-8 size-28 object-cover grayscale contrast-125" /> : null}
            <h1 className="t-h1 mt-6">{String(r.display_name).toLowerCase()}</h1>
            <dl className="mt-8 grid grid-cols-2 gap-6 border-t border-white/20 pt-6">
              <div><dt className="t-label text-white/50">registro</dt><dd className="t-num mt-1 text-xl font-bold text-acid">{String(r.registration_number)}</dd></div>
              <div><dt className="t-label text-white/50">emissão</dt><dd className="mt-1 text-xl font-bold">{new Date(String(r.issued_at)).toLocaleDateString("pt-BR")}</dd></div>
              {r.show_city !== false && r.city ? <div><dt className="t-label text-white/50">cidade</dt><dd className="mt-1 font-bold">{String(r.city)} · {String(r.uf)}</dd></div> : null}
              {r.founder_number ? <div><dt className="t-label text-white/50">membro fundador</dt><dd className="mt-1 font-bold">nº {String(r.founder_number)}</dd></div> : null}
            </dl>
            {r.public_profile ? <Link href={`/atleta/${r.slug}`} className="mt-8 inline-block underline">ver perfil esportivo</Link> : null}
          </>
        ) : (
          <p className="mt-6 font-serif text-lg text-white/70">Este código não corresponde a uma identidade ativa. A credencial pode ter sido revogada ou o QR substituído pelo titular.</p>
        )}
        <p className="mt-12 text-xs text-white/60">{BRAND.credentialDisclaimer} Consulta realizada em {new Date().toLocaleString("pt-BR")}.</p>
      </div>
    </main>
  );
}
