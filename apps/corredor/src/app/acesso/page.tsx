import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Logo } from "@/components/ui/Logo";
import { gateEnabled } from "@/lib/gate";
import { GateForm } from "./GateForm";

export const metadata: Metadata = { title: "Acesso restrito", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

/** Fase fechada: só os donos da iniciativa entram. */
export default async function Acesso({ searchParams }: { searchParams: Promise<{ volta?: string }> }) {
  if (!gateEnabled()) redirect("/");
  const back = (await searchParams).volta ?? "/";
  return (
    <main className="grain flex min-h-[100svh] items-center bg-black text-white">
      <div className="grid-ed w-full">
        <div className="col-span-full lg:col-span-6">
          <Logo tone="light" className="text-[26px]" />
          <h1 className="t-h1 mt-10">acesso restrito.</h1>
          <p className="t-lead mt-3 text-white/80">O Nosso Pace está em construção. Por enquanto, só os donos da iniciativa entram.</p>
          <GateForm back={back} />
        </div>
      </div>
    </main>
  );
}
