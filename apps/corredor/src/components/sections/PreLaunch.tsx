import Link from "next/link";
import { BRAND } from "@/config/brand";

/** Aviso de pré-lançamento (cadastro ainda fechado em produção). */
export function PreLaunch({ title = "o cadastro abre em breve." }: { title?: string }) {
  return (
    <section className="grain flex min-h-[100svh] items-center bg-black text-white">
      <div className="grid-ed w-full pt-[var(--header-h)]">
        <div className="col-span-full lg:col-span-8">
          <p className="t-label mb-6 text-acid">o ranking da corrida de rua do brasil · grátis</p>
          <h1 className="t-display">{title}</h1>
          <p className="t-lead mt-6 max-w-xl text-white/80">Em {BRAND.launch} você coloca suas melhores marcas no ranking do Brasil. Enquanto isso, veja como vai ficar: abra um perfil de exemplo, com dados inventados.</p>
          <div className="mt-8 flex flex-wrap gap-3">
            {/* <a> (não Link): sem prefetch, a rota cria um perfil simulado por visitante. */}
            <a href="/demo" data-cta="demo-profile" className="inline-flex h-14 items-center gap-3 bg-acid px-6 font-bold text-black">Ver um perfil de exemplo <span aria-hidden>→</span></a>
            <Link href="/ranking" className="inline-flex h-14 items-center border border-white px-6 font-bold">Ver o ranking</Link>
            <a href="/admin/demo" className="inline-flex h-14 items-center border border-white/50 px-6 font-bold text-white/90">Ver o painel de gestão (exemplo)</a>
          </div>
          <p className="mt-10 font-mono text-xs uppercase text-white/70">{BRAND.tagline} {BRAND.hashtag}</p>
        </div>
      </div>
    </section>
  );
}
