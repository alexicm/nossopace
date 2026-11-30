import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { currentProfile } from "@/lib/server/auth";
import { SIGNUP_OPEN } from "@/lib/server/launch";
import { myClub } from "@/features/clubs/service";
import { ClubForm } from "@/features/clubs/ClubForm";
import { Levels } from "@/features/clubs/Levels";
import { maskCnpj } from "@/lib/cnpj";

export const metadata: Metadata = { title: "Minha assessoria", robots: { index: false } };
export const dynamic = "force-dynamic";

const STATUS = { EM_ANALISE: ["em análise", "bg-sun", "Nossa equipe está conferindo. Resposta em até 3 dias úteis."], APROVADA: ["aprovada", "bg-acid", "Sua assessoria já aparece no Nosso Pace."], RECUSADA: ["precisa de ajuste", "bg-pink", "Veja o recado da equipe, ajuste os dados e salve: o cadastro volta para análise."] } as const;

/** Área da assessoria: status, nível e edição dos dados (login por código). */
export default async function MinhaAssessoria() {
  if (!SIGNUP_OPEN) redirect("/assessorias/cadastro");
  const p = await currentProfile();
  if (!p) redirect("/assessorias/cadastro");
  const c = await myClub(p.id);
  if (!c) redirect("/assessorias/cadastro");
  const st = STATUS[c.status as keyof typeof STATUS] ?? STATUS.EM_ANALISE;
  const initial = {
    name: String(c.name), kind: String(c.kind), instagram: (c.instagram as string) ?? "", website: (c.website as string) ?? "", membersRange: (c.members_range as string) ?? "",
    trainingCities: ((c.training_cities as string[]) ?? []).join(", "), contactName: String(c.contact_name), contactRole: (c.contact_role as string) ?? "", contactPhone: (c.contact_phone as string) ?? "",
    cep: ((c.cep as string) ?? "").trim(), street: (c.street as string) ?? "", number: (c.number as string) ?? "", complement: (c.complement as string) ?? "", district: (c.district as string) ?? "",
    city: String(c.city), uf: String(c.uf).trim(), cnpj: ((c.cnpj as string) ?? "").trim(),
  };
  return (
    <section className="grid-ed gap-y-8 bg-paper pb-20 pt-[calc(var(--header-h)+48px)]">
      <div className="col-span-full lg:col-span-9">
        <p className="t-label">minha assessoria</p>
        <h1 className="t-h1 mt-2">{String(c.name)}.</h1>
        <div className={`mt-5 border-2 border-black p-5 ${st[1]}`} role="status">
          <p className="font-mono text-xs uppercase">situação</p>
          <p className="text-3xl font-black italic">{st[0]}</p>
          <p className="mt-1">{st[2]}</p>
          {c.review_note ? <p className="mt-3 border-t border-black/20 pt-3"><strong>Recado da equipe:</strong> {String(c.review_note)}</p> : null}
          {c.cnpj ? <p className="mt-2 text-sm">CNPJ {maskCnpj(String(c.cnpj))} · {c.cnpj_status === "ATIVA" ? "ativo na Receita" : c.cnpj_status === "A_CONFERIR" ? "a equipe vai conferir" : "não está ativo"}</p> : null}
        </div>
        <div className="mt-6"><Levels current={String(c.level)} /></div>
      </div>
      <div className="col-span-full lg:col-span-9">
        <h2 className="t-h2 mb-4">seus dados.</h2>
        <ClubForm signedIn demo={false} initial={initial} email={p.email} />
      </div>
    </section>
  );
}
