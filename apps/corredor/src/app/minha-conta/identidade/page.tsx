import { requireAthlete, cardDataFor } from "@/features/profile/data";
import { CardViewer } from "@/features/identity/CardViewer";
import { Soon } from "@/components/ui/Tag";

export const dynamic = "force-dynamic";

export default async function Identidade() {
  const { identity, prefs } = await requireAthlete();
  const card = await cardDataFor(identity, { owner: true, showCity: prefs.show_city, showPhoto: prefs.show_photo });
  return (
    <div className="space-y-10">
      <h1 className="t-h1">meu pace id.</h1>
      <CardViewer data={card} />
      <div className="flex flex-wrap gap-3">
        <a href="/api/identity/card?format=png" className="flex h-12 items-center bg-black px-5 text-sm font-bold text-white">Baixar PNG</a>
        <a href="/api/identity/card?format=pdf" className="flex h-12 items-center border border-black px-5 text-sm font-bold">Baixar PDF</a>
        <a href="/api/identity/card?format=png&variant=social" className="flex h-12 items-center border border-black px-5 text-sm font-bold">Imagem para redes</a>
        <span className="flex h-12 items-center gap-2 px-2 text-sm text-mute">Apple Wallet / Google Wallet <Soon /></span>
      </div>
      <dl className="grid gap-6 border-t border-black/15 pt-6 text-sm md:grid-cols-3">
        <div><dt className="t-label text-mute">registro</dt><dd className="t-num mt-1 text-xl font-bold">{identity.registrationNumber}</dd></div>
        <div><dt className="t-label text-mute">emissão</dt><dd className="mt-1 text-xl font-bold">{new Date(identity.issuedAt).toLocaleDateString("pt-BR")}</dd></div>
        <div><dt className="t-label text-mute">verificação pública</dt><dd className="mt-1"><a className="underline" href={`/verificar/${identity.verificationToken}`}>abrir página de verificação</a></dd></div>
      </dl>
      <p className="max-w-xl text-sm text-mute">O QR leva a uma página que confirma a autenticidade mostrando só o que você autorizou. Se a carteirinha for exposta indevidamente, gere um novo QR em Meu perfil: o anterior deixa de funcionar.</p>
    </div>
  );
}
