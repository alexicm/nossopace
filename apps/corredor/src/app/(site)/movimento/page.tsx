import type { Metadata } from "next";
import { PageHero } from "@/components/sections/PageHero";
import { Manifesto } from "@/components/sections/Manifesto";
import { HowItWorks } from "@/components/sections/HowItWorks";

export const metadata: Metadata = { title: "O movimento", description: "Por que existe uma infraestrutura independente para os corredores brasileiros.", alternates: { canonical: "/movimento" } };

export default function MovimentoPage() {
  return (
    <>
      <PageHero dark label="o movimento" title="o movimento é nosso." lead="Nosso Pace, powered by RUNZ. Transformar o futuro da corrida brasileira: uma identidade para cada corredor, uma nova história para a corrida do país." />
      <Manifesto />
      <HowItWorks />
    </>
  );
}
