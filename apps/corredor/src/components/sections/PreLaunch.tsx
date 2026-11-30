import Link from "next/link";
import { BRAND } from "@/config/brand";

/** Aviso de pré-lançamento (cadastro ainda fechado em produção). */
export function PreLaunch({ title = "o cadastro abre em breve." }: { title?: string }) {
  return (
    <section className="grain flex min-h-[100svh] items-center bg-black text-white">
      <div className="grid-ed w-full pt-[var(--header-h)]">
        <div className="col-span-full lg:col-span-8">
          <p className="t-label mb-6 text-acid">meu pace id · pré-lançamento</p>
          <h1 className="t-display">{title}</h1>
          <p className="t-lead mt-6 max-w-xl text-white/80">O Pace ID nasce com o lançamento nacional em {BRAND.launch}. Até lá, explore o Nosso Ranking e o guia das melhores corridas do Brasil.</p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link href="/ranking" className="inline-flex h-14 items-center bg-white px-6 font-bold text-black">Ver o Nosso Ranking</Link>
            <Link href="/eventos" className="inline-flex h-14 items-center border border-white px-6 font-bold">Guia das corridas 2026</Link>
          </div>
          <p className="mt-10 font-mono text-xs uppercase text-white/70">{BRAND.tagline} {BRAND.hashtag}</p>
        </div>
      </div>
    </section>
  );
}
