import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { currentProfile } from "@/lib/server/auth";
import { SIGNUP_OPEN } from "@/lib/server/launch";
import { myClub } from "@/features/clubs/service";
import { ClubForm } from "@/features/clubs/ClubForm";

export const metadata: Metadata = { title: "Cadastrar assessoria", robots: { index: false } };
export const dynamic = "force-dynamic";

export default async function CadastroAssessoria() {
  const demo = !SIGNUP_OPEN;
  const p = demo ? null : await currentProfile();
  if (p && (await myClub(p.id))) redirect("/assessoria");
  return (
    <section className="grid-ed gap-y-6 bg-paper pb-20 pt-[calc(var(--header-h)+48px)]">
      <div className="col-span-full lg:col-span-8">
        <p className="t-label">assessorias · cadastro grátis</p>
        <h1 className="t-h1 mt-2">cadastre sua assessoria.</h1>
        <p className="t-lead mt-3">4 partes rápidas. Só o nome, a cidade e o responsável são obrigatórios.</p>
      </div>
      <div className="col-span-full lg:col-span-9"><ClubForm signedIn={!!p} demo={demo} email={p?.email} /></div>
    </section>
  );
}
