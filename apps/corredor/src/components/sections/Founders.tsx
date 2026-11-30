import { AnimatedNumber } from "@/components/motion/AnimatedNumber";
import { ButtonLink } from "@/components/ui/Button";
import { TextReveal } from "@/components/motion/TextReveal";
import { RunzStars } from "@/components/paper/Paper";
import { Postmark } from "@/features/identity/Postmark";

/** 10 · Os primeiros 10 mil. Contador real (founder_counter); selo simbólico, sem vantagens esportivas. */
export function Founders({ issued, cap }: { issued: number; cap: number }) {
  const left = Math.max(0, cap - issued);
  return (
    <section aria-labelledby="founders-title" className="grain grain-light relative overflow-hidden bg-sun py-24 lg:py-36">
      <div className="grid-ed gap-y-10">
        <div className="col-span-full lg:col-span-7">
          <p className="t-label mb-6 flex items-center gap-3"><span className="t-num">09</span><span className="h-px w-10 bg-black" />membros fundadores</p>
          <p className="text-[clamp(3rem,8.5vw,8.5rem)] font-black italic lowercase leading-[0.85] tracking-[-0.05em]">os primeiros <span className="paper-cut inline-block bg-pink px-3 text-white">10 mil.</span></p>
          <TextReveal as="h2" className="t-h2 mt-8 max-w-2xl"><span id="founders-title">faça parte da primeira geração do nosso pace.</span></TextReveal>
        </div>
        <div className="stamp-frame col-span-full self-end text-cobalt lg:col-span-5 lg:col-start-8">
          <div className="p-6 text-black">
          <div className="mb-4 flex items-center justify-between"><RunzStars className="w-20" color="#FF025A" /><Postmark year={2027} waves={false} className="h-24 w-auto" tone="#1D3FD8" /></div>
          <dl className="grid grid-cols-2 border-t-2 border-black pt-4">
            <div><dt className="t-label text-black/75">identidades emitidas</dt><dd className="mt-2 text-5xl font-black italic"><AnimatedNumber value={issued} /></dd></div>
            <div><dt className="t-label text-black/75">selos restantes</dt><dd className="mt-2 text-5xl font-black italic"><AnimatedNumber value={left} /></dd></div>
          </dl>
          <p className="mt-6 font-serif text-black/70">Cada uma das 10 mil primeiras identidades concluídas recebe um selo permanente de membro fundador, pela ordem de conclusão. É um reconhecimento simbólico: não dá prioridade em patrocínios nem em classificações.</p>
          <div className="mt-8"><ButtonLink href="/cadastro">Criar minha identidade</ButtonLink></div>
          </div>
        </div>
      </div>
    </section>
  );
}
