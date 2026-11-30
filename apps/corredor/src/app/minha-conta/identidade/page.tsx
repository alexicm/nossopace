import { requireAthlete, cardDataFor } from "@/features/profile/data";
import { CardViewer } from "@/features/identity/CardViewer";
import { Soon } from "@/components/ui/Tag";

export const dynamic = "force-dynamic";

export default async function Identidade() {
  const { identity, prefs } = await requireAthlete();
  const card = await cardDataFor(identity, { owner: true, showCity: prefs.show_city, showPhoto: prefs.show_photo });
  return (
    <div className="space-y-10">
      <div><p className="t-label">meu pace id</p><h1 className="t-h1">minha carteirinha.</h1></div>
      <CardViewer data={card} />
      <div className="flex flex-wrap gap-3">
        <a href="/api/identity/card?format=png" className="flex h-12 items-center bg-black px-5 text-sm font-bold text-white">Baixar imagem</a>
        <a href="/api/identity/card?format=pdf" className="flex h-12 items-center border border-black px-5 text-sm font-bold">Baixar para imprimir (PDF)</a>
        <a href="/api/identity/card?format=png&variant=social" className="flex h-12 items-center border border-black px-5 text-sm font-bold">Postar nas redes</a>
        <span className="flex h-12 items-center gap-2 px-2 text-sm text-mute">Guardar no celular <Soon /></span>
      </div>
      <dl className="grid gap-6 border-t border-black/15 pt-6 text-sm md:grid-cols-3">
        <div><dt className="t-label text-mute">número</dt><dd className="t-num mt-1 text-xl font-bold">{identity.registrationNumber}</dd></div>
        <div><dt className="t-label text-mute">desde</dt><dd className="mt-1 text-xl font-bold">{new Date(identity.issuedAt).toLocaleDateString("pt-BR")}</dd></div>
        <div><dt className="t-label text-mute">conferir carteirinha</dt><dd className="mt-1"><a className="underline" href={`/verificar/${identity.verificationToken}`}>ver como os outros conferem</a></dd></div>
      </dl>
      <p className="max-w-xl text-sm text-mute">O quadradinho (QR) da carteirinha abre uma página que mostra que ela é verdadeira, só com o que você deixou mostrar. Se alguém copiar sua carteirinha, gere um QR novo em Meus dados: o antigo para de funcionar.</p>
    </div>
  );
}
