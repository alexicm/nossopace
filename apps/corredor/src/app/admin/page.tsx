import Link from "next/link";
import { LayoutDashboard } from "lucide-react";
import { requireStaff } from "@/features/admin/access";
import { audit } from "@/features/admin/audit";
import { overview, queueCounts } from "@/features/admin/queries";
import { BarList, DailyBars, Panel, StatCard, UfHeatMap } from "@/features/admin/ui";
import { PageTitle } from "@/features/admin/ui";
import { GoogleBrazilMap } from "@/features/admin/GoogleBrazilMap";

export const metadata = { title: "Visão geral" };

/** Visão geral: números do negócio + o que precisa de atenção agora. */
export default async function AdminHome() {
  const staff = await requireStaff();
  if (!staff.demo) await audit(staff, "admin.view", { type: "admin" });
  const [o, q] = await Promise.all([overview(), queueCounts()]);
  const k = o.k;
  const cap = k.fundadores_cap || 10000;
  const fundPct = Math.min(100, Math.round(((k.fundadores ?? 0) / cap) * 1000) / 10);

  const todo = [
    { n: q.marcas, label: "marcas informadas para conferir", href: "/admin/corridas/marcas" },
    { n: q.pedidos, label: "pedidos “é meu” para conferir", href: "/admin/pedidos" },
    { n: q.lgpd, label: "pedidos de dados pessoais (LGPD) · prazo de 15 dias", href: "/admin/lgpd" },
    { n: q.assessorias, label: "assessorias esperando aprovação", href: "/admin/assessorias" },
    { n: q.empresas, label: "empresas novas para contatar", href: "/admin/empresas" },
    { n: q.qualidade, label: "problemas de qualidade nos dados", href: "/admin/qualidade" },
  ];

  return (
    <>
      <PageTitle icon={LayoutDashboard} title="visão geral." lead={`Números do Nosso Pace hoje, ${new Date().toLocaleDateString("pt-BR", { dateStyle: "long" })}.`} />

      <section aria-label="Números principais" className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <StatCard label="cadastros hoje" value={k.hoje ?? 0} hint={`${(k.semana ?? 0).toLocaleString("pt-BR")} em 7 dias · ${(k.mes ?? 0).toLocaleString("pt-BR")} em 30`} tone="dark" />
        <StatCard label="carteirinhas" value={k.carteirinhas ?? 0} hint={`${(k.ativas ?? 0).toLocaleString("pt-BR")} ativas`} />
        <StatCard label="fundadores" value={`${(k.fundadores ?? 0).toLocaleString("pt-BR")}`} hint={`${fundPct.toLocaleString("pt-BR")}% dos ${cap.toLocaleString("pt-BR")}`} tone="ok" />
        <StatCard label="corridas conferidas" value={k.corridas_conferidas ?? 0} hint={`${(k.resultados ?? 0).toLocaleString("pt-BR")} resultados na base`} />
        <StatCard label="assessorias" value={k.assessorias ?? 0} hint={`${k.assessorias_ok ?? 0} aprovadas · ${k.assessorias_cnpj ?? 0} com CNPJ`} href="/admin/assessorias" />
        <StatCard label="empresas" value={k.empresas ?? 0} hint="interessadas em parceria" href="/admin/empresas" />
        <StatCard label="buscas no ranking" value={k.buscas ?? 0} hint={`30 dias · ${(k.ranking_visitas ?? 0).toLocaleString("pt-BR")} visitas`} />
        <StatCard label="corridas publicadas" value={k.edicoes_publicadas ?? 0} hint="no ranking" href="/admin/corridas" />
      </section>

      <div className="grid gap-6 xl:grid-cols-[1.2fr_1fr]">
        <Panel title="precisa de você." action={<span className="font-mono text-xs uppercase">filas</span>}>
          <ul className="divide-y divide-black/10">
            {todo.map((t) => (
              <li key={t.href}>
                <Link href={t.href} className="flex items-center gap-4 py-3">
                  <span className={`t-num grid h-12 min-w-12 place-items-center px-2 text-lg font-semibold ${t.n > 0 ? "bg-red-50 text-red-700 ring-1 ring-inset ring-red-600/20" : "bg-emerald-50 text-emerald-800 ring-1 ring-inset ring-emerald-600/20"}`}>{t.n}</span>
                  <span className="flex-1 font-bold">{t.label}</span>
                  <span aria-hidden>→</span>
                </Link>
              </li>
            ))}
          </ul>
        </Panel>
        <Panel title="fundadores.">
          <p className="t-num text-4xl font-semibold tabular-nums">{(k.fundadores ?? 0).toLocaleString("pt-BR")}<span className="text-xl text-black/60"> / {cap.toLocaleString("pt-BR")}</span></p>
          <div className="mt-4 h-6 rounded-xl border border-black/10 bg-white"><div className="h-full origin-left rounded-full bg-black" style={{ transform: `scaleX(${fundPct / 100})` }} /></div>
          <p className="mt-2 text-sm text-black/75">Vagas restantes: <strong>{Math.max(0, cap - (k.fundadores ?? 0)).toLocaleString("pt-BR")}</strong>.</p>
        </Panel>
      </div>

      <Panel title="cadastros por dia." action={<span className="font-mono text-xs uppercase">últimos 30 dias</span>}>
        <DailyBars days={o.daily} label="Cadastros por dia" />
      </Panel>

      <div className="grid gap-6 xl:grid-cols-2">
        <Panel title="funil do cadastro.">
          <BarList items={o.funnel.map((f, i) => ({ ...f, hint: i === 0 || !o.funnel[0]!.value ? undefined : `${Math.round((f.value / o.funnel[0]!.value) * 100)}%` }))} max={o.funnel[0]?.value || 1} />
          <p className="mt-3 text-xs text-black/70">Quantas contas chegaram a cada passo. Onde a barra cai muito, as pessoas estão desistindo.</p>
        </Panel>
        <Panel title="de onde vieram.">
          {o.sources.length ? <BarList items={o.sources} /> : <p className="text-black/70">Ainda sem cadastros nos últimos 30 dias.</p>}
          <p className="mt-3 text-xs text-black/70">Origem do link (utm_source) dos cadastros dos últimos 30 dias.</p>
        </Panel>
      </div>

      <Panel title="o brasil no nosso pace.">
        <div className="grid items-start gap-6 lg:grid-cols-[1fr_1fr]">
          {process.env.GOOGLE_MAPS_API_KEY ? <GoogleBrazilMap apiKey={process.env.GOOGLE_MAPS_API_KEY} counts={o.byUf} fallback={<UfHeatMap counts={o.byUf} />} /> : <UfHeatMap counts={o.byUf} />}
          <div className="space-y-6">
            <div><p className="text-xs font-medium text-black/60 mb-2">por região</p><BarList items={o.byRegion} /></div>
            <div><p className="text-xs font-medium text-black/60 mb-2">estados com mais carteirinhas</p>{o.topUf.length ? <BarList items={o.topUf} /> : <p className="text-black/70">Ainda sem carteirinhas.</p>}</div>
          </div>
        </div>
      </Panel>

      <p className="text-xs text-black/70">Documentos privados dos corredores não aparecem no painel. Cada acesso e cada ação ficam registrados em Atividades.</p>
    </>
  );
}
