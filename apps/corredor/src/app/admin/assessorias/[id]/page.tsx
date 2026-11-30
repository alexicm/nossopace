import Link from "next/link";
import { notFound } from "next/navigation";
import { Flag } from "lucide-react";
import { requireStaff } from "@/features/admin/access";
import { can } from "@/features/admin/roles";
import { Panel, PageTitle, StatusTag, fmtDateTime } from "@/features/admin/ui";
import { getClub, KINDS } from "@/features/clubs/service";
import { linkAliasAction, recheckCnpjAction, reviewClubAction, unlinkAliasAction } from "@/features/clubs/actions";
import { teamRankings, DISTANCES } from "@/features/ranking/data";
import { maskCnpj } from "@/lib/cnpj";
import { teamKey } from "@trb/shared";

export const metadata = { title: "Assessoria" };

export default async function AdminAssessoria({ params }: { params: Promise<{ id: string }> }) {
  const staff = await requireStaff();
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const c = await getClub(id);
  if (!c) notFound();
  const allowed = can(staff.role, "clubs.review");
  const cd = (c.cnpj_data ?? null) as Record<string, string> | null;
  // Sugestões: nomes de equipe que aparecem nos resultados e se parecem com a assessoria.
  const words = String(c.name).toLowerCase().replace(/simulação · /, "").split(/\s+/).filter((w) => w.length > 3);
  const teams = new Map<string, string>();
  for (const d of DISTANCES) for (const t of (await teamRankings(d, "M", null)).volume) teams.set(t.key, t.name);
  const suggestions = [...teams.entries()].filter(([k, n]) => !c.aliases.includes(k) && words.some((w) => n.toLowerCase().includes(w))).slice(0, 8);
  const btn = "h-11 px-4 text-sm font-semibold disabled:opacity-40";
  const row = (k: string, v: unknown) => <div className="grid grid-cols-[9rem_1fr] gap-2 border-b border-black/10 py-2 text-sm"><dt className="text-black/70">{k}</dt><dd className="font-bold">{v ? String(v) : "—"}</dd></div>;

  return (
    <>
      <Link href="/admin/assessorias" className="text-sm font-bold underline">← todas as assessorias</Link>
      <PageTitle icon={Flag} title={`${String(c.name)}.`} lead={`${KINDS[c.kind as keyof typeof KINDS]} · ${String(c.city)}/${String(c.uf).trim()} · cadastrada em ${fmtDateTime(String(c.created_at))}`}>
        <div className="flex flex-wrap gap-2"><StatusTag tone={c.status === "APROVADA" ? "ok" : c.status === "RECUSADA" ? "bad" : "wait"}>{c.status === "EM_ANALISE" ? "em análise" : String(c.status).toLowerCase()}</StatusTag><StatusTag tone={c.level === "CNPJ_VERIFICADO" ? "ok" : "mute"}>{c.level === "CNPJ_VERIFICADO" ? "CNPJ verificado" : String(c.level).toLowerCase()}</StatusTag></div>
      </PageTitle>
      {!allowed && <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900">{staff.demo ? "Painel de exemplo: nada pode ser alterado." : "Seu papel só permite ver."}</p>}

      <div className="grid gap-6 xl:grid-cols-2">
        <Panel title="decisão.">
          <form action={reviewClubAction} className="space-y-3">
            <input type="hidden" name="id" value={id} />
            <label className="block"><span className="text-xs font-medium text-black/60">recado para a assessoria (obrigatório para recusar)</span><textarea name="note" rows={3} defaultValue={(c.review_note as string) ?? ""} disabled={!allowed} className="mt-1 w-full rounded-lg border border-black/15 p-2" /></label>
            <div className="flex flex-wrap gap-2">
              <button name="decision" value="APROVADA" disabled={!allowed} className={`${btn} bg-black text-white`}>aprovar</button>
              <button name="decision" value="RECUSADA" disabled={!allowed} className={`${btn} rounded-lg border border-red-200 bg-red-50 text-red-700`}>pedir ajuste / recusar</button>
              <button name="decision" value="EM_ANALISE" disabled={!allowed} className={`${btn} rounded-xl border border-black/10 bg-white`}>voltar para análise</button>
            </div>
            {c.reviewed_by ? <p className="text-xs text-black/70">Última decisão: {String(c.reviewed_by)} · {fmtDateTime(String(c.reviewed_at))}</p> : null}
          </form>
        </Panel>
        <Panel title="CNPJ.">
          {c.cnpj ? (
            <>
              <p className="t-num text-xl font-semibold">{maskCnpj(String(c.cnpj))}</p>
              <div className="mt-2"><StatusTag tone={c.cnpj_status === "ATIVA" ? "ok" : "wait"}>{c.cnpj_status === "ATIVA" ? "ativo na Receita" : c.cnpj_status === "NAO_ATIVA" ? "não ativo" : c.cnpj_status === "NAO_ENCONTRADO" ? "não encontrado" : "a conferir"}</StatusTag></div>
              {cd && <dl className="mt-3">{row("razão social", cd.razao_social)}{row("nome fantasia", cd.nome_fantasia)}{row("situação", cd.situacao)}{row("cidade", [cd.municipio, cd.uf].filter(Boolean).join(" · "))}{row("atividade", cd.atividade)}{row("abertura", cd.abertura)}</dl>}
              <form action={recheckCnpjAction} className="mt-3"><input type="hidden" name="id" value={id} /><button disabled={!allowed} className={`${btn} rounded-lg border border-black/15`}>consultar a Receita de novo</button></form>
              <p className="mt-2 text-xs text-black/70">Consultado em {fmtDateTime(c.cnpj_checked_at as string)}. Dados públicos; não guardamos o quadro de sócios.</p>
            </>
          ) : <p>Sem CNPJ. Pode ser aprovada normalmente (nível “aprovada”).</p>}
        </Panel>
      </div>

      <div className="grid gap-6 xl:grid-cols-2">
        <Panel title="dados.">
          <dl>{row("instagram", c.instagram ? `@${c.instagram}` : null)}{row("site", c.website)}{row("alunos", c.members_range)}{row("treinam em", (c.training_cities as string[]).join(", "))}
            {row("responsável", c.contact_name)}{row("cargo", c.contact_role)}{row("e-mail", c.contact_email)}{row("whatsapp", c.contact_phone)}
            {row("endereço", [c.street, c.number, c.complement, c.district].filter(Boolean).join(", "))}{row("cidade", `${c.city}/${String(c.uf).trim()}`)}{row("CEP", c.cep)}</dl>
          {c.instagram ? <a href={`https://instagram.com/${c.instagram}`} target="_blank" rel="noopener noreferrer" className="mt-3 inline-block font-bold underline">abrir o Instagram ↗</a> : null}
        </Panel>
        <Panel title="nomes de equipe no ranking.">
          <p className="mb-3 text-sm">Ligue os nomes que os alunos usam nas inscrições. Quando aprovada, o selo aparece no ranking de assessorias.</p>
          <ul className="mb-3 flex flex-wrap gap-2">
            {c.aliases.length === 0 && <li className="text-sm text-black/70">Nenhum nome ligado ainda.</li>}
            {c.aliases.map((k) => (
              <li key={k}><form action={unlinkAliasAction} className="flex items-center gap-1 rounded-lg border border-emerald-600/20 bg-emerald-50 px-2 py-1 text-sm font-medium text-emerald-800"><input type="hidden" name="id" value={id} /><input type="hidden" name="key" value={k} />{k}<button disabled={!allowed} aria-label={`desligar ${k}`} className="ml-1 px-1">×</button></form></li>
            ))}
          </ul>
          {suggestions.length > 0 && <p className="text-xs font-medium text-black/60 mb-1">parecidos nos resultados</p>}
          <ul className="mb-3 flex flex-wrap gap-2">
            {suggestions.map(([k, n]) => <li key={k}><form action={linkAliasAction}><input type="hidden" name="id" value={id} /><input type="hidden" name="team" value={n} /><button disabled={!allowed} className="rounded-lg border border-dashed border-black/30 px-2 py-1 text-sm disabled:opacity-40">+ {n}</button></form></li>)}
          </ul>
          <form action={linkAliasAction} className="flex gap-2"><input type="hidden" name="id" value={id} />
            <label className="flex-1"><span className="sr-only">Nome da equipe</span><input name="team" placeholder="nome como aparece no resultado" disabled={!allowed} className="rounded-lg h-11 w-full rounded-lg border border-black/15 px-2" /></label>
            <button disabled={!allowed} className={`${btn} bg-black text-white`}>ligar</button></form>
          <p className="mt-2 text-xs text-black/70">Chave usada: {teamKey(String(c.name)) || "—"} (nomes são comparados sem acento e sem maiúsculas).</p>
        </Panel>
      </div>
    </>
  );
}
