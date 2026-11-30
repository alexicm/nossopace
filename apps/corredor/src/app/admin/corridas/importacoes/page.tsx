import Link from "next/link";
import { CalendarDays } from "lucide-react";
import { requireStaff } from "@/features/admin/access";
import { Empty, PageTitle, StatusTag, fmtDateTime } from "@/features/admin/ui";
import { RacesNav } from "@/features/admin/RacesNav";
import { JOB, listJobs } from "@/features/admin/races";

export const metadata = { title: "Importações" };

export default async function Importacoes() {
  await requireStaff();
  const jobs = await listJobs();
  return (
    <>
      <PageTitle icon={CalendarDays} title="importações." lead="Cada arquivo ou coleta vira uma importação, com registro de tudo o que aconteceu." />
      <RacesNav current="/admin/corridas/importacoes" />
      {jobs.length === 0 ? <Empty>Nenhuma importação ainda.</Empty> : (
        <ul className="space-y-2">{jobs.map((j) => {
          const s = JOB[String(j.status)] ?? (["mute", String(j.status)] as const);
          const st = (j.stats ?? {}) as Record<string, number>;
          return (
            <li key={String(j.id)}><Link href={`/admin/corridas/importacoes/${j.id}`} className="flex flex-wrap items-center gap-3 rounded-xl border border-black/10 bg-white p-3 hover:border-black/25">
              <StatusTag tone={s[0]}>{s[1]}</StatusTag>
              <span className="font-bold">{String(j.event ?? j.input_file_name ?? j.input_url ?? "importação")} {j.year ? String(j.year) : ""}</span>
              <span className="text-sm text-black/70">{String(j.input_file_name ?? j.source_id)}{st.imported != null ? ` · ${st.imported} importados` : ""}</span>
              <span className="ml-auto font-mono text-xs">{fmtDateTime(String(j.created_at))}{j.requested_by ? ` · ${j.requested_by}` : ""}</span>
            </Link></li>
          );
        })}</ul>
      )}
    </>
  );
}
