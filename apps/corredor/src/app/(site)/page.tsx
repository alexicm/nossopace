import { Hero } from "@/components/sections/Hero";
import { WhatIsIt } from "@/components/sections/WhatIsIt";
import { CityTicker } from "@/components/sections/CityTicker";
import { BrazilType } from "@/components/sections/BrazilType";
import { Manifesto } from "@/components/sections/Manifesto";
import { IdentityAssembly } from "@/components/sections/IdentityAssembly";
import { Territory } from "@/components/sections/Territory";
import { Ranking } from "@/components/sections/Ranking";
import { Calendar } from "@/components/sections/Calendar";
import { Archive } from "@/components/sections/Archive";
import { HowItWorks } from "@/components/sections/HowItWorks";
import { Founders } from "@/components/sections/Founders";
import { FinalCta } from "@/components/sections/FinalCta";
import { foundersIssued } from "@/features/onboarding/service";

export const dynamic = "force-dynamic";

export default async function Home() {
  const f = await foundersIssued();
  return (
    <>
      <Hero />
      <WhatIsIt />
      <CityTicker />
      <Manifesto />
      <BrazilType />
      <IdentityAssembly />
      <Territory />
      <Ranking />
      <Calendar />
      <Archive />
      <HowItWorks />
      <Founders issued={f.issued} cap={f.cap} />
      <FinalCta />
    </>
  );
}
