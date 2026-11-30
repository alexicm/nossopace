import { TextReveal } from "@/components/motion/TextReveal";
import { RaceLine } from "@/components/motion/RaceLine";

export function PageHero({ label, title, lead, dark = false }: { label: string; title: string; lead?: string; dark?: boolean }) {
  return (
    <section data-theme={dark ? "dark" : undefined} className={`${dark ? "on-dark bg-black text-white" : "bg-white"} pb-12 pt-[calc(var(--header-h)+56px)]`}>
      <div className="grid-ed">
        <p className={`t-label col-span-full mb-6 ${dark ? "text-white/60" : "text-mute"}`}>{label}</p>
        <TextReveal as="h1" className="t-display col-span-full lg:col-span-10" delay={0.1}>{title}</TextReveal>
        {lead && <p className={`t-lead col-span-full mt-6 lg:col-span-6 ${dark ? "text-white/75" : ""}`}>{lead}</p>}
      </div>
      <RaceLine variant="start" className="mt-12 h-[20px]" runner={false} start="top 95%" end="top 40%" />
    </section>
  );
}
