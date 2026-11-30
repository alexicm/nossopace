import type { Metadata } from "next";
import { PageHero } from "@/components/sections/PageHero";
import { Calendar } from "@/components/sections/Calendar";
import { GuideBoard } from "@/features/guide/GuideBoard";
import { loadGuide } from "@/features/guide/data";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Nosso Circuito · calendário nacional", description: "Calendário nacional de corridas de rua por estado, cidade, distância e período.", alternates: { canonical: "/eventos" } };

export default async function EventosPage() {
  const guide = await loadGuide();
  return (
    <>
      <PageHero label="nosso circuito" title="um país em movimento." lead="O calendário abre com provas confirmadas pelas organizações. Não publicamos datas que não foram confirmadas." />
      {guide && <GuideBoard guide={guide} />}
      <Calendar />
    </>
  );
}
