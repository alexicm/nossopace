"use client";
import { useState, useTransition } from "react";
import { CheckCircle2 } from "lucide-react";
import { createLeadAction } from "./actions";
import { Agree, CnpjField, Input, Section, Select, TextArea, Toggle } from "@/features/forms/ui";

const INTERESTS: [string, string][] = [["patrocinio", "Patrocínio da plataforma"], ["beneficios", "Benefícios para corredores"], ["ativacao", "Ativação em corridas"], ["dados", "Dados e ranking"]];
const SIZES = ["1-10", "11-50", "51-200", "201-1000", "1000+"];

/** Formulário de empresas: o caminho (parceria / apoio a atletas) vem do botão escolhido na página. */
export function LeadForm({ track }: { track: "parceria" | "apoio_atletas" }) {
  const [v, setV] = useState({ company: "", cnpj: "", contactName: "", contactRole: "", email: "", phone: "", companySize: "", message: "" });
  const [interest, setInterest] = useState<string[]>(track === "apoio_atletas" ? ["apoio_atletas"] : []);
  const [consent, setConsent] = useState(false);
  const [err, setErr] = useState<{ field?: string; msg: string } | null>(null);
  const [done, setDone] = useState<null | "demo" | "ok">(null);
  const [pending, start] = useTransition();
  const set = (k: keyof typeof v) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setV({ ...v, [k]: e.target.value });
  const fe = (f: string) => (err?.field === f ? err.msg : undefined);

  if (done) return (
    <div className="border-2 border-black bg-acid/30 p-8" role="status">
      <CheckCircle2 size={40} aria-hidden />
      <h3 className="mt-3 text-3xl font-black italic">{done === "demo" ? "deu certo (demonstração)." : "obrigado! vamos falar com você."}</h3>
      <p className="mt-2 max-w-xl text-lg">{done === "demo" ? "Este é o site de demonstração: nada foi gravado. No lançamento, nossa equipe responde em até 2 dias úteis." : "Nossa equipe responde em até 2 dias úteis, pelo e-mail ou WhatsApp que você deixou."}</p>
    </div>
  );

  return (
    <form noValidate className="space-y-6" onSubmit={(e) => { e.preventDefault(); start(async () => {
      const r = await createLeadAction({ ...v, track, interest, companySize: v.companySize || null, consent });
      if (!r.ok) { setErr({ field: r.field, msg: r.error }); return; }
      setDone(r.demo ? "demo" : "ok");
    }); }}>
      <Section n={1} title="a empresa">
        <div className="md:col-span-2"><Input label="Nome da empresa" name="company" value={v.company} onChange={set("company")} error={fe("company")} /></div>
        <CnpjField value={v.cnpj} onChange={(x) => setV({ ...v, cnpj: x })} error={fe("cnpj")} hint="Opcional. Com o CNPJ, já conferimos os dados da empresa na Receita." />
        <Select label="Tamanho da empresa" name="companySize" value={v.companySize} onChange={set("companySize")}><option value="">escolha</option>{SIZES.map((s) => <option key={s} value={s}>{s} pessoas</option>)}</Select>
      </Section>
      <Section n={2} title="quem fala com a gente">
        <Input label="Seu nome" name="contactName" autoComplete="name" value={v.contactName} onChange={set("contactName")} error={fe("contactName")} />
        <Input label="Cargo" name="contactRole" value={v.contactRole} onChange={set("contactRole")} />
        <Input label="E-mail" name="email" type="email" autoComplete="email" value={v.email} onChange={set("email")} error={fe("email")} />
        <Input label="WhatsApp (se quiser)" name="phone" type="tel" autoComplete="tel" value={v.phone} onChange={set("phone")} />
      </Section>
      <Section n={3} title={track === "apoio_atletas" ? "sobre o apoio" : "o que interessa"}>
        {track === "parceria" && (
          <div className="md:col-span-2"><p className="text-sm font-bold">Marque o que quiser</p>
            <div className="mt-1.5 flex flex-wrap gap-2">{INTERESTS.map(([k, l]) => <Toggle key={k} on={interest.includes(k)} onClick={() => setInterest(interest.includes(k) ? interest.filter((x) => x !== k) : [...interest, k])}>{l}</Toggle>)}</div>
          </div>
        )}
        <div className="md:col-span-2"><TextArea label="Conte um pouco (se quiser)" name="message" value={v.message} onChange={set("message")} maxLength={1000} /></div>
      </Section>
      <Agree id="consent" checked={consent} onChange={setConsent} error={fe("consent")}>Aceito que o Nosso Pace entre em contato sobre esta conversa. Veja a <a href="/privacidade" className="underline">política de privacidade</a>.</Agree>
      {err && !err.field && <p role="alert" className="font-bold text-pink">{err.msg}</p>}
      <button disabled={pending} className="h-14 bg-black px-8 font-black text-white disabled:opacity-50">{pending ? "enviando…" : "Quero conversar"}</button>
    </form>
  );
}
