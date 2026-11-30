"use client";
import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2 } from "lucide-react";
import { requestCodeAction, verifyCodeAction } from "@/features/onboarding/actions";
import { addressAction, saveClubAction } from "./actions";
import { Agree, CnpjField, Input, Section, Select, Toggle } from "@/features/forms/ui";

const KINDS = [["ASSESSORIA", "Assessoria"], ["CLUBE", "Clube de corrida"], ["GRUPO", "Grupo de corrida"]] as const;
const RANGES = ["1-20", "21-50", "51-150", "151-500", "500+"] as const;
const UFS = ["AC","AL","AM","AP","BA","CE","DF","ES","GO","MA","MG","MS","MT","PA","PB","PE","PI","PR","RJ","RN","RO","RR","RS","SC","SE","SP","TO"];

export type ClubFormValues = {
  name: string; kind: string; instagram: string; website: string; membersRange: string; trainingCities: string;
  contactName: string; contactRole: string; contactPhone: string;
  cep: string; street: string; number: string; complement: string; district: string; city: string; uf: string; cnpj: string;
};
const EMPTY: ClubFormValues = { name: "", kind: "ASSESSORIA", instagram: "", website: "", membersRange: "", trainingCities: "", contactName: "", contactRole: "", contactPhone: "", cep: "", street: "", number: "", complement: "", district: "", city: "", uf: "", cnpj: "" };

/** Cadastro (ou edição) da assessoria. Sem login: primeiro o e-mail com código. Pré-lançamento: demonstração. */
export function ClubForm({ signedIn, demo, initial, email: initialEmail }: { signedIn: boolean; demo: boolean; initial?: Partial<ClubFormValues>; email?: string }) {
  const router = useRouter();
  const [logged, setLogged] = useState(signedIn || demo);
  const [email, setEmail] = useState(initialEmail ?? "");
  const [code, setCode] = useState("");
  const [sent, setSent] = useState<{ dev?: string } | null>(null);
  const [v, setV] = useState<ClubFormValues>({ ...EMPTY, ...initial });
  const [terms, setTerms] = useState(!!initial?.name);
  const [err, setErr] = useState<{ field?: string; msg: string } | null>(null);
  const [done, setDone] = useState<null | "demo" | "ok">(null);
  const [pending, start] = useTransition();
  const set = (k: keyof ClubFormValues) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setV({ ...v, [k]: e.target.value });
  const fe = (f: string) => (err?.field === f ? err.msg : undefined);

  // CEP completo → preenche rua, bairro, cidade e estado.
  useEffect(() => {
    const cep = v.cep.replace(/\D/g, "");
    if (cep.length !== 8) return;
    let alive = true;
    addressAction(cep).then((r) => { if (alive && r.ok) setV((x) => ({ ...x, street: x.street || r.street, district: x.district || r.district, city: r.city, uf: r.uf })); });
    return () => { alive = false; };
  }, [v.cep]);

  if (done) {
    return (
      <div className="border-2 border-black bg-acid/30 p-8">
        <CheckCircle2 size={40} aria-hidden />
        <h2 className="mt-3 text-3xl font-black italic">{done === "demo" ? "deu certo (demonstração)." : "recebemos seu cadastro!"}</h2>
        <p className="mt-2 max-w-xl text-lg">{done === "demo"
          ? "Este é o site de demonstração: nada foi gravado. No lançamento, sua assessoria entra na fila e nossa equipe responde em até 3 dias úteis."
          : "Nossa equipe confere em até 3 dias úteis. Você acompanha tudo na sua área da assessoria."}</p>
      </div>
    );
  }

  if (!logged) {
    return (
      <div className="border-2 border-black bg-white p-6">
        <p className="text-xl font-black italic">primeiro, o e-mail do responsável.</p>
        <p className="mt-1 text-sm text-black/75">Sem senha: mandamos um código. Com esse e-mail você acompanha e edita o cadastro depois.</p>
        <div className="mt-4 grid gap-3 md:grid-cols-[1fr_auto] md:items-end">
          {!sent ? (
            <>
              <Input label="E-mail do responsável" name="email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} error={fe("email")} />
              <button type="button" disabled={pending} onClick={() => start(async () => {
                const r = await requestCodeAction(email);
                if (!r.ok) return setErr({ field: "email", msg: r.error });
                setErr(null); setSent({ dev: r.data?.devCode });
              })} className="h-12 bg-black px-5 font-bold text-white disabled:opacity-50">{pending ? "enviando…" : "Receber código"}</button>
            </>
          ) : (
            <>
              <Input label={`Código enviado para ${email}`} name="code" inputMode="numeric" maxLength={6} value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))} error={fe("code")} />
              <button type="button" disabled={pending} onClick={() => start(async () => {
                const r = await verifyCodeAction(email, code);
                if (!r.ok) return setErr({ field: "code", msg: r.error });
                setErr(null); setLogged(true); router.refresh();
              })} className="h-12 bg-black px-5 font-bold text-white disabled:opacity-50">{pending ? "conferindo…" : "Confirmar"}</button>
            </>
          )}
        </div>
        {sent?.dev && <p role="status" className="mt-3 border border-black/30 bg-sun/40 p-3 text-sm">Demonstração: o seu código é <strong className="t-num">{sent.dev}</strong>.</p>}
      </div>
    );
  }

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    start(async () => {
      const r = await saveClubAction({
        ...v, membersRange: v.membersRange || null, trainingCities: v.trainingCities.split(",").map((x) => x.trim()).filter(Boolean), terms,
      });
      if (!r.ok) { setErr({ field: r.field, msg: r.error }); document.getElementById(r.field ?? "")?.focus(); return; }
      setErr(null);
      if (r.demo) return setDone("demo");
      if (initial?.name) { router.refresh(); setDone("ok"); return; }
      router.push("/assessoria");
    });
  };

  return (
    <form onSubmit={submit} className="space-y-6" noValidate>
      {demo && <p className="bg-sun p-3 text-sm font-bold">Demonstração: você pode preencher e testar tudo (inclusive o CNPJ), mas nada é gravado.</p>}
      <Section n={1} title="a assessoria" lead="Como ela aparece no Nosso Pace e no ranking de assessorias.">
        <div className="md:col-span-2"><Input label="Nome da assessoria" name="name" value={v.name} onChange={set("name")} error={fe("name")} /></div>
        <div className="md:col-span-2">
          <p className="text-sm font-bold">É uma…</p>
          <div className="mt-1.5 flex flex-wrap gap-2">{KINDS.map(([k, l]) => <Toggle key={k} on={v.kind === k} onClick={() => setV({ ...v, kind: k })}>{l}</Toggle>)}</div>
        </div>
        <Input label="Instagram" name="instagram" placeholder="@suaassessoria" value={v.instagram} onChange={set("instagram")} error={fe("instagram")} />
        <Input label="Site (se tiver)" name="website" placeholder="https://" value={v.website} onChange={set("website")} />
        <Select label="Quantos alunos, mais ou menos?" name="membersRange" value={v.membersRange} onChange={set("membersRange")}>
          <option value="">prefiro não dizer</option>{RANGES.map((r) => <option key={r} value={r}>{r} alunos</option>)}
        </Select>
        <Input label="Cidades onde treinam" name="trainingCities" placeholder="ex.: Goiânia, Anápolis" value={v.trainingCities} onChange={set("trainingCities")} hint="Separe por vírgula." />
      </Section>

      <Section n={2} title="CNPJ (se tiver)" lead="Não é obrigatório. Quem tem CNPJ ativo ganha o selo “CNPJ verificado” e aparece com mais destaque.">
        <CnpjField value={v.cnpj} onChange={(x) => setV({ ...v, cnpj: x })} error={fe("cnpj")} />
      </Section>

      <Section n={3} title="responsável" lead="Quem fala pela assessoria. Não pedimos CPF.">
        <Input label="Nome completo" name="contactName" autoComplete="name" value={v.contactName} onChange={set("contactName")} error={fe("contactName")} />
        <Input label="Cargo (se quiser)" name="contactRole" placeholder="ex.: treinador, dono" value={v.contactRole} onChange={set("contactRole")} />
        <Input label="WhatsApp" name="contactPhone" type="tel" autoComplete="tel" placeholder="(62) 90000-0000" value={v.contactPhone} onChange={set("contactPhone")} error={fe("contactPhone")} />
        {initialEmail && <Input label="E-mail (login)" name="emailro" value={initialEmail} readOnly hint="Para trocar o e-mail, fale com a gente." />}
      </Section>

      <Section n={4} title="endereço" lead="Digite o CEP que a gente completa o resto.">
        <Input label="CEP" name="cep" inputMode="numeric" placeholder="00000-000" value={v.cep} onChange={set("cep")} error={fe("cep")} />
        <Input label="Rua" name="street" autoComplete="address-line1" value={v.street} onChange={set("street")} />
        <Input label="Número" name="number" value={v.number} onChange={set("number")} />
        <Input label="Complemento" name="complement" value={v.complement} onChange={set("complement")} />
        <Input label="Bairro" name="district" value={v.district} onChange={set("district")} />
        <Input label="Cidade" name="city" value={v.city} onChange={set("city")} error={fe("city")} />
        <Select label="Estado" name="uf" value={v.uf} onChange={set("uf")} error={fe("uf")}><option value="">escolha</option>{UFS.map((u) => <option key={u} value={u}>{u}</option>)}</Select>
      </Section>

      <Agree id="terms" checked={terms} onChange={setTerms} error={fe("terms")}>
        Confirmo que represento esta assessoria e aceito os <a href="/termos" className="underline">termos de uso</a> e a <a href="/privacidade" className="underline">política de privacidade</a>.
      </Agree>
      {err && !err.field && <p role="alert" className="font-bold text-pink">{err.msg}</p>}
      <button disabled={pending} className="h-14 bg-black px-8 text-base font-black text-white disabled:opacity-50">{pending ? "enviando…" : initial?.name ? "Salvar alterações" : "Enviar cadastro"}</button>
    </form>
  );
}
