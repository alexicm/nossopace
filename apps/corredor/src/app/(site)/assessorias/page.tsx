import type { Metadata } from "next";
import { Eye, Trophy, Users } from "lucide-react";
import { PageHero } from "@/components/sections/PageHero";
import { ButtonLink } from "@/components/ui/Button";
import { Levels } from "@/features/clubs/Levels";

export const metadata: Metadata = { title: "Assessorias", description: "Cadastre sua assessoria, clube ou grupo de corrida no Nosso Pace. Grátis. CNPJ opcional.", alternates: { canonical: "/assessorias" } };

const GAINS = [
  { icon: Trophy, title: "Sua assessoria no ranking", text: "Aparece no ranking de assessorias do Brasil, com o nome certo e o selo." },
  { icon: Users, title: "Seus alunos juntos", text: "Os tempos dos alunos aparecem ligados à assessoria. Em breve: painel da equipe." },
  { icon: Eye, title: "Mais gente te encontra", text: "Corredores da sua cidade acham sua assessoria pelo Nosso Pace." },
];

export default function Assessorias() {
  return (
    <>
      <PageHero label="assessorias, clubes e grupos de corrida" title="sua assessoria no nosso pace." lead="Cadastro grátis. Com ou sem CNPJ. Leva 5 minutos." />
      <section className="grid-ed gap-y-10 bg-paper py-16">
        <ol className="col-span-full grid gap-4 md:grid-cols-3">
          {GAINS.map((g) => (
            <li key={g.title} className="border-2 border-black bg-white p-6">
              <span aria-hidden className="grid size-20 place-items-center rounded-full bg-black text-acid"><g.icon size={40} /></span>
              <h2 className="mt-5 text-2xl font-black leading-tight">{g.title}</h2>
              <p className="mt-2 text-lg text-black/80">{g.text}</p>
            </li>
          ))}
        </ol>
        <div className="col-span-full">
          <h2 className="t-h2">como funciona.</h2>
          <p className="mt-2 max-w-2xl text-lg">Você cadastra, nossa equipe confere e a assessoria sobe de nível. Com CNPJ ativo, ela chega ao nível mais alto.</p>
          <div className="mt-6"><Levels /></div>
        </div>
        <div className="col-span-full flex flex-wrap items-center gap-4">
          <ButtonLink href="/assessorias/cadastro" variant="black">Cadastrar minha assessoria</ButtonLink>
          <a href="/assessoria" className="font-bold underline">Já cadastrei: ver como está</a>
        </div>
      </section>
    </>
  );
}
