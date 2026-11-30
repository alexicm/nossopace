import type { Metadata } from "next";
import { PageHero } from "@/components/sections/PageHero";
import { Manifesto } from "@/components/sections/Manifesto";
import { HowItWorks } from "@/components/sections/HowItWorks";

export const metadata: Metadata = { title: "O movimento", description: "Por que existe o Nosso Pace: a carteirinha digital gratuita de quem corre no Brasil.", alternates: { canonical: "/movimento" } };

export default function MovimentoPage() {
  return (
    <>
      <PageHero dark label="o movimento" title="o movimento é nosso." lead="Nosso Pace é a carteirinha digital de quem corre no Brasil. Grátis. Uma carteirinha para cada corredor, seus tempos guardados e seu lugar no ranking. Feito com a RUNZ." />
      <Manifesto />
      <HowItWorks />
    </>
  );
}
