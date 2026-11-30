import { IdCard, MapPinned, Trophy } from "lucide-react";
import { ButtonLink } from "@/components/ui/Button";

/**
 * "O que é", em 3 desenhos. Para ser entendido por qualquer pessoa, em qualquer região, mesmo lendo pouco:
 * um desenho grande + uma palavra-chave + uma frase curta. Mesma ordem e mesmos desenhos no resto do site.
 */
export const PILLARS = [
  { icon: Trophy, word: "marcas", title: "Suas melhores marcas", text: "Seus melhores tempos de 5, 10, 21 e 42 km, num lugar só." },
  { icon: MapPinned, word: "ranking", title: "Seu lugar no ranking", text: "Veja onde você está na sua cidade, no seu estado e no Brasil." },
  { icon: IdCard, word: "carteirinha", title: "De brinde: sua carteirinha", text: "Com seu nome e um número de corredor só seu. Grátis." },
] as const;

export function WhatIsIt() {
  return (
    <section aria-labelledby="what-title" className="bg-paper py-20 lg:py-28">
      <div className="grid-ed gap-y-10">
        <div className="col-span-full lg:col-span-9">
          <p className="t-label mb-5">o que é o nosso pace?</p>
          <h2 id="what-title" className="text-[clamp(2.2rem,5.6vw,4.6rem)] font-black italic leading-[0.95] tracking-[-0.04em]">
            o ranking da corrida de rua do brasil. <span className="whitespace-nowrap bg-acid px-2">é grátis.</span>
          </h2>
        </div>

        <ol className="col-span-full grid gap-4 md:grid-cols-3">
          {PILLARS.map((p, i) => (
            <li key={p.word} className="flex flex-col border-2 border-black bg-white p-6">
              <div className="flex items-center justify-between">
                <span aria-hidden className="grid h-24 w-24 place-items-center rounded-full bg-black text-acid">
                  <p.icon size={52} strokeWidth={1.8} />
                </span>
                <span aria-hidden className="t-num text-6xl font-black italic text-black/15">{i + 1}</span>
              </div>
              <h3 className="mt-6 text-2xl font-black leading-tight">{p.title}</h3>
              <p className="mt-2 text-lg leading-snug text-black/80">{p.text}</p>
            </li>
          ))}
        </ol>

        <div className="col-span-full flex flex-wrap items-center gap-4">
          <ButtonLink href="/cadastro" variant="black">Colocar minhas marcas</ButtonLink>
          <p className="text-base text-black/75">Não achou sua prova? Você mesmo cadastra. Leva 3 minutos.</p>
        </div>
      </div>
    </section>
  );
}
