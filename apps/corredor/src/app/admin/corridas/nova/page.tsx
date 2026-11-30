import { CalendarDays } from "lucide-react";
import { requireStaff } from "@/features/admin/access";
import { can } from "@/features/admin/roles";
import { PageTitle } from "@/features/admin/ui";
import { RacesNav, ReadOnlyNote } from "@/features/admin/RacesNav";
import { EditionForm } from "@/features/admin/EditionForm";

export const metadata = { title: "Nova corrida" };

export default async function NovaCorrida() {
  const staff = await requireStaff();
  const allowed = can(staff.role, "races.edit");
  return (
    <>
      <PageTitle icon={CalendarDays} title="nova corrida." lead="Cadastre a corrida do ano. Sem data confirmada? Deixe em branco: o site mostra “data a confirmar”." />
      <RacesNav current="/admin/corridas/nova" />
      <ReadOnlyNote demo={staff.demo} allowed={allowed} />
      <EditionForm disabled={!allowed} />
    </>
  );
}
