import "server-only";
import { db } from "@/lib/server/db";
import { BRAZIL_UFS, REGIONS } from "@/features/territory/brazil-map";

/** Contagens das filas (menu lateral + "precisa de você"). Tolerante a tabelas vazias. */
export async function queueCounts() {
  const [r] = await (await db()).query<Record<string, number>>(`select
      (select count(*)::int from result_claims where status in ('PENDING','EVIDENCE_REQUESTED')) pedidos,
      (select count(*)::int from privacy_requests where status in ('OPEN','IN_REVIEW')) lgpd,
      (select count(*)::int from running_clubs where status = 'EM_ANALISE') assessorias,
      (select count(*)::int from sponsor_leads where status = 'NEW') empresas,
      (select count(*)::int from reported_marks where status = 'EM_CONFERENCIA') marcas,
      (select count(*)::int from quality_issues where status = 'OPEN') + (select count(*)::int from result_conflicts where status = 'OPEN') qualidade`);
  return r as { pedidos: number; lgpd: number; assessorias: number; empresas: number; qualidade: number; marcas: number };
}

/** Números do negócio para a Visão geral. */
export async function overview() {
  const d = await db();
  const [k] = await d.query<Record<string, number>>(`select
      (select count(*)::int from profiles) contas,
      (select count(*)::int from profiles where created_at >= date_trunc('day', now())) hoje,
      (select count(*)::int from profiles where created_at >= now() - interval '7 days') semana,
      (select count(*)::int from profiles where created_at >= now() - interval '30 days') mes,
      (select count(*)::int from athlete_identities) carteirinhas,
      (select count(*)::int from athlete_identities where status = 'ACTIVE') ativas,
      (select issued from founder_counter where id = 1) fundadores,
      (select cap from founder_counter where id = 1) fundadores_cap,
      (select count(*)::int from running_clubs) assessorias,
      (select count(*)::int from running_clubs where status = 'APROVADA') assessorias_ok,
      (select count(*)::int from running_clubs where level = 'CNPJ_VERIFICADO') assessorias_cnpj,
      (select count(*)::int from sponsor_leads) empresas,
      (select count(*)::int from result_claims where status = 'APPROVED') corridas_conferidas,
      (select count(*)::int from race_results) resultados,
      (select count(*)::int from race_editions where published) edicoes_publicadas,
      (select count(*)::int from analytics_events where name = 'ranking_search' and created_at >= now() - interval '30 days') buscas,
      (select count(*)::int from analytics_events where name = 'ranking_viewed' and created_at >= now() - interval '30 days') ranking_visitas`);

  const daily = await d.query<{ d: string; n: number }>(
    `select g::date::text d, coalesce(count(p.id), 0)::int n
       from generate_series(date_trunc('day', now()) - interval '29 days', date_trunc('day', now()), interval '1 day') g
       left join profiles p on p.created_at >= g and p.created_at < g + interval '1 day'
      group by g order by g`);

  // Funil: quantas contas chegaram (pelo menos) a cada passo do cadastro.
  const steps = await d.query<{ step: number; n: number }>(`select onboarding_step step, count(*)::int n from profiles group by 1`);
  const at = (k: number) => steps.filter((s) => Number(s.step) >= k).reduce((a, b) => a + b.n, 0);
  const funnel = [
    { label: "1 · criou a conta", value: at(1) },
    { label: "2 · informou os dados", value: at(3) },
    { label: "3 · disse onde corre", value: at(4) },
    { label: "4 · foto (ou pulou)", value: at(5) },
    { label: "5 · como corre", value: at(6) },
    { label: "6 · carteirinha pronta", value: at(7) },
  ];

  const ufRows = await d.query<{ uf: string; n: number }>(`select uf, count(*)::int n from athlete_locations group by uf`);
  const byUf = Object.fromEntries(ufRows.map((r) => [r.uf.trim(), r.n]));
  const regionOf = Object.fromEntries(BRAZIL_UFS.map((u) => [u.uf, u.regiao]));
  const byRegion = REGIONS.map((r) => ({ label: r, value: ufRows.filter((u) => regionOf[u.uf.trim()] === r).reduce((a, b) => a + b.n, 0) }));
  const topUf = [...ufRows].sort((a, b) => b.n - a.n).slice(0, 8).map((u) => ({ label: BRAZIL_UFS.find((x) => x.uf === u.uf.trim())?.nome ?? u.uf, value: u.n }));

  const sources = await d.query<{ src: string; n: number }>(
    `select coalesce(nullif(acquisition->>'utm_source',''), 'direto') src, count(*)::int n from profiles where created_at >= now() - interval '30 days' group by 1 order by 2 desc limit 6`);

  return { k: k as Record<string, number>, daily, funnel, byUf, byRegion, topUf, sources: sources.map((s) => ({ label: s.src, value: s.n })) };
}
