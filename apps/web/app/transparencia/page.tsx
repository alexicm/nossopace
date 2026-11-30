import { db } from "@/lib/db";
import { Badge } from "../_ui";

export const dynamic = "force-dynamic";
export const metadata = { title: "Transparência" };

export default async function Transparencia() {
  const d = await db();
  const sources = await d.query<Record<string, unknown>>(`select id, name, collection_policy, policy_reason, policy_evidence_url from data_sources order by collection_policy, name`);
  return (
    <div className="space-y-6 max-w-4xl">
      <h1 className="text-3xl font-semibold tracking-tight">Transparência</h1>
      <p className="text-mute text-sm">De onde vêm os dados e o que fazemos com cada fonte. Fontes cujos termos proíbem coleta automatizada não são coletadas; buscamos licença ou arquivo autorizado.</p>
      <ul className="space-y-3">
        {sources.map((s) => (
          <li key={String(s.id)} className="rounded-xl border border-line bg-panel p-4">
            <div className="flex items-center gap-3"><span className="font-medium">{String(s.name)}</span><Badge v={String(s.collection_policy)} /></div>
            <p className="text-sm text-mute mt-1">{String(s.policy_reason ?? "")}</p>
            {s.policy_evidence_url ? <a href={String(s.policy_evidence_url)} className="text-xs text-sky underline" target="_blank" rel="noopener nofollow">evidência</a> : null}
          </li>
        ))}
      </ul>
      <section className="rounded-xl border border-line bg-panel p-5 text-sm text-mute">
        <h2 className="font-medium text-text">Correções e remoções (LGPD)</h2>
        <p className="mt-2">Resultado errado, nome trocado ou pedido de remoção/oposição: use o canal de privacidade. Registramos cada pedido e a decisão. Não usamos CPF ou e-mail em páginas públicas nem os enviamos a serviços de IA.</p>
      </section>
    </div>
  );
}
