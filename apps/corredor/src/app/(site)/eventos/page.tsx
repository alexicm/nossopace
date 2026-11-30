import type { Metadata } from "next";
import { PageHero } from "@/components/sections/PageHero";
import { Calendar } from "@/components/sections/Calendar";
import { GuideBoard } from "@/features/guide/GuideBoard";
import { loadGuide } from "@/features/guide/data";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Calendário e guia de corridas", description: "Calendário nacional de corridas de rua por estado, cidade, distância e período.", alternates: { canonical: "/eventos" } };

export default async function EventosPage() {
  const guide = await loadGuide();
  return (
    <>
      <PageHero label="nosso circuito · calendário de corridas" title="um país em movimento." lead="Onde correr no Brasil. As melhores corridas de cada distância e, em breve, as datas de todas elas." />
      {guide && <GuideBoard guide={guide} />}
      <Calendar />
    </>
  );
}
