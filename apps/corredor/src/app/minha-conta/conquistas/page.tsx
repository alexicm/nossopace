import { loadProfile } from "@/features/profile/loader";
import { ProfileHeader, ProfileTabs } from "@/features/profile/ProfileHeader";
import { Passport } from "@/features/results/Passport";
import { BestMarks } from "@/features/results/BestMarks";

export const dynamic = "force-dynamic";

export default async function Conquistas() {
  const p = await loadProfile();
  const { identity } = p;
  return (
    <div>
      <ProfileHeader name={identity.name} photoUrl={identity.hasPhoto ? `/api/photo/${identity.athleteId}` : null} registration={identity.registrationNumber} place={identity.city ? `${identity.city} · ${identity.uf}` : null} founder={identity.founderNumber} entryYear={identity.entryYear} stats={p.stats} />
      <ProfileTabs active="conquistas" />
      <div className="mt-8 grid gap-10 xl:grid-cols-[1fr_340px]">
        <section aria-labelledby="pass-full" className="grain grain-light bg-paper p-6">
          <h2 id="pass-full" className="t-h2">meu percurso.</h2>
          <p className="mt-2 max-w-xl font-serif text-black/80">Cada carimbo tem uma regra pública. Só resultados validados na sua identidade contam: nada de autodeclaração.</p>
          <div className="mt-6"><Passport badges={p.badges} /></div>
        </section>
        <aside><h2 className="text-2xl font-black italic">minhas marcas.</h2><div className="mt-4"><BestMarks marks={p.marks} /></div></aside>
      </div>
    </div>
  );
}
