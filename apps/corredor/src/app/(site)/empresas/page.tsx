import type { Metadata } from "next";
import Link from "next/link";
import { Handshake, HeartHandshake } from "lucide-react";
import { PageHero } from "@/components/sections/PageHero";
import { SIGNUP_OPEN } from "@/lib/server/launch";
import { LeadForm } from "@/features/leads/LeadForm";

export const metadata: Metadata = { title: "Para empresas", description: "Sua empresa no movimento da corrida brasileira: parceria com o Nosso Pace ou apoio a atletas.", alternates: { canonical: "/empresas" } };

const PATHS = {
  parceria: { icon: Handshake, title: "Ser parceiro do Nosso Pace", text: "Patrocínio, benefícios para quem corre, ativação em corridas e dados do ranking. Fale com milhões de corredores do Brasil inteiro.", tag: null },
  apoio_atletas: { icon: HeartHandshake, title: "Apoiar atletas", text: "Um programa para levar talentos da corrida mais longe. Estamos construindo com parceiros: deixe seu contato e conte o que imagina.", tag: "em construção" },
} as const;

export default async function Empresas({ searchParams }: { searchParams: Promise<{ caminho?: string }> }) {
  const sp = await searchParams;
  const track = sp.caminho === "apoio_atletas" ? "apoio_atletas" : sp.caminho === "parceria" ? "parceria" : null;
  return (
    <>
      <PageHero label="para empresas" title="sua empresa no movimento." lead="Escolha um caminho. A gente responde em até 2 dias úteis." />
      <section className="grid-ed gap-y-8 bg-paper py-16">
        <div className="col-span-full grid gap-4 md:grid-cols-2">
          {(Object.keys(PATHS) as (keyof typeof PATHS)[]).map((k) => {
            const p = PATHS[k]; const on = track === k;
            return (
              <Link key={k} href={`/empresas?caminho=${k}#formulario`} aria-current={on ? "true" : undefined} scroll={false}
                className={`block border-2 border-black p-6 transition-transform hover:-translate-y-0.5 hover:shadow-[6px_6px_0_#000] ${on ? "bg-acid" : "bg-white"}`}>
                <div className="flex items-start justify-between gap-3">
                  <span aria-hidden className="grid size-20 place-items-center rounded-full bg-black text-acid"><p.icon size={40} /></span>
                  {p.tag && <span className="bg-sun px-2 py-1 font-mono text-xs font-bold uppercase">{p.tag}</span>}
                </div>
                <h2 className="mt-5 text-2xl font-black leading-tight">{p.title}</h2>
                <p className="mt-2 text-lg text-black/80">{p.text}</p>
                <p className="mt-4 font-bold underline">{on ? "você escolheu este caminho ↓" : "escolher este caminho →"}</p>
              </Link>
            );
          })}
        </div>
        <div id="formulario" className="col-span-full scroll-mt-28 lg:col-span-9">
          {track ? (
            <>
              <h2 className="t-h2 mb-4">{PATHS[track].title.toLowerCase()}.</h2>
              {!SIGNUP_OPEN && <p className="mb-4 bg-sun p-3 text-sm font-bold">Demonstração: você pode preencher e testar (inclusive o CNPJ), mas nada é gravado.</p>}
              <LeadForm key={track} track={track} />
            </>
          ) : <p className="text-lg">Escolha um dos caminhos acima para abrir o formulário.</p>}
        </div>
      </section>
    </>
  );
}
