import { BadgeCheck, CircleCheck, ClipboardList } from "lucide-react";

/** Os 3 níveis da assessoria, em desenho + palavra (mesmos nomes no site, no painel e no ranking). */
export const LEVELS = [
  { k: "CADASTRADA", icon: ClipboardList, title: "cadastrada", text: "Você mandou os dados. Nossa equipe confere em até 3 dias úteis." },
  { k: "APROVADA", icon: CircleCheck, title: "aprovada", text: "A assessoria aparece no Nosso Pace e no ranking de assessorias." },
  { k: "CNPJ_VERIFICADO", icon: BadgeCheck, title: "CNPJ verificado", text: "Aprovada e com CNPJ ativo na Receita: selo de destaque e mais confiança." },
] as const;

export function Levels({ current }: { current?: string }) {
  return (
    <ol className="grid gap-3 md:grid-cols-3">
      {LEVELS.map((l, i) => {
        const on = current === l.k;
        return (
          <li key={l.k} className={`border-2 border-black p-5 ${on ? "bg-acid" : "bg-white"}`} aria-current={on ? "step" : undefined}>
            <div className="flex items-center justify-between"><l.icon size={36} aria-hidden /><span className="t-num text-4xl font-black italic text-black/20">{i + 1}</span></div>
            <p className="mt-3 text-xl font-black italic">{l.title}</p>
            <p className="mt-1 text-sm">{l.text}</p>
          </li>
        );
      })}
    </ol>
  );
}

export function ClubSeal({ level, compact }: { level: string; compact?: boolean }) {
  if (level === "CNPJ_VERIFICADO") return <span title="Assessoria aprovada, com CNPJ ativo" className="inline-flex items-center gap-1 bg-acid px-1.5 py-0.5 text-[11px] font-bold text-black"><BadgeCheck size={13} aria-hidden />{compact ? "CNPJ" : "CNPJ verificado"}</span>;
  if (level === "APROVADA") return <span title="Assessoria aprovada pelo Nosso Pace" className="inline-flex items-center gap-1 bg-paper px-1.5 py-0.5 text-[11px] font-bold text-black"><CircleCheck size={13} aria-hidden />{compact ? "ok" : "aprovada"}</span>;
  return null;
}
