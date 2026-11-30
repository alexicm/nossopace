import { CalendarDays } from "lucide-react";
import { requireStaff } from "@/features/admin/access";
import { can } from "@/features/admin/roles";
import { PageTitle } from "@/features/admin/ui";
import { RacesNav, ReadOnlyNote } from "@/features/admin/RacesNav";
import { ImportWizard } from "@/features/admin/ImportWizard";
import { FIELD_LABEL } from "@/features/admin/races";

export const metadata = { title: "Importar resultados" };
export const maxDuration = 300; // importação roda no servidor (arquivos de até ~5 mil linhas)

export default async function Importar() {
  const staff = await requireStaff();
  const allowed = can(staff.role, "results.import");
  return (
    <>
      <PageTitle icon={CalendarDays} title="importar resultados." lead="Suba o arquivo de resultados de uma corrida. Nada entra no ranking sem você publicar." />
      <RacesNav current="/admin/corridas/importar" />
      <ReadOnlyNote demo={staff.demo} allowed={allowed} />
      <ImportWizard disabled={!allowed} fields={Object.entries(FIELD_LABEL).map(([key, label]) => ({ key, label }))} />
    </>
  );
}
