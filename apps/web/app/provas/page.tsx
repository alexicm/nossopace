import Link from "next/link";
import { editions } from "@/lib/queries";
import { Badge, Empty, fmtDate, fmtInt } from "../_ui";

export const dynamic = "force-dynamic";
export const metadata = { title: "Provas" };

export default async function Provas() {
  const eds = await editions();
  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-semibold tracking-tight">Provas</h1>
      {eds.length === 0 ? <Empty>Nenhuma prova importada.</Empty> : (
        <ul className="divide-y divide-line rounded-xl border border-line bg-panel">
          {eds.map((e) => (
            <li key={String(e.id)}>
              <Link href={`/provas/${e.slug}/${e.year}`} className="flex flex-wrap items-center gap-4 px-4 py-3 hover:bg-panel-2">
                <span className="font-medium">{e.edition_number ? `${e.edition_number}ª ` : ""}{String(e.name)}</span>
                <span className="text-xs text-mute">{fmtDate(e.event_date)} · {String(e.timing_company ?? "")}</span>
                <span className="text-xs text-mute">{String(e.distances ?? "")}</span>
                {!e.published && <Badge v="UNDER_REVIEW" />}
                <span className="ml-auto num">{fmtInt(e.results)}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
