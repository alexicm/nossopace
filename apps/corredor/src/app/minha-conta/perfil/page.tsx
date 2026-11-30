import { requireAthlete } from "@/features/profile/data";
import { ProfileSettings } from "@/features/profile/ProfileSettings";

export const dynamic = "force-dynamic";

export default async function Perfil() {
  const { identity, prefs, sport, profile } = await requireAthlete();
  return (
    <div className="space-y-10">
      <h1 className="t-h1">meus dados.</h1>
      <ProfileSettings athleteId={identity.athleteId} hasPhoto={identity.hasPhoto} slug={identity.slug} prefs={prefs} sport={sport} email={profile.email} />
    </div>
  );
}
