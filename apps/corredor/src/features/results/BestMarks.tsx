import { formatPace, formatRaceTime } from "@trb/shared";
import type { BestMark } from "./badges";

export function BestMarks({ marks }: { marks: BestMark[] }) {
  const n = marks.filter((m) => m.timeMs).length;
  return (
    <div>
      <p className="inline-flex items-center gap-2 bg-sun px-3 py-1.5 font-mono text-xs font-bold uppercase text-black"><span className="size-2 bg-black" aria-hidden />{n} {n === 1 ? "marca validada" : "marcas validadas"}</p>
      <dl className="mt-4 divide-y divide-black/10 border-y border-black/10">
        {marks.map((m) => (
          <div key={m.key} className="grid grid-cols-[1fr_auto] items-baseline gap-x-3 py-3">
            <dt className="font-bold">{m.label}</dt>
            <dd className="t-num text-right text-xl font-black italic">{m.timeMs ? formatRaceTime(m.timeMs) : "—"}{m.basis === "reported" && <abbr title="Tempo publicado pela fonte sem indicar se é bruto ou líquido" className="ml-1 align-super text-[10px] font-bold not-italic text-pink no-underline">pub</abbr>}</dd>
            {m.timeMs && <dd className="col-span-2 text-xs text-black/70">{m.eventName} · {m.eventDate ? new Date(m.eventDate + "T12:00").toLocaleDateString("pt-BR") : ""} · {formatPace(m.paceSecPerKm)}</dd>}
          </div>
        ))}
      </dl>
      <p className="mt-3 text-xs text-black/70">Baseado só em resultados oficiais validados na sua identidade.</p>
    </div>
  );
}
