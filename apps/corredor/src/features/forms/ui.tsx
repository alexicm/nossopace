"use client";
import { useEffect, useState, useTransition } from "react";
import { BadgeCheck, CircleAlert, LoaderCircle } from "lucide-react";
import { isValidCnpj, maskCnpj, normalizeCnpj } from "@/lib/cnpj";
import { checkCnpjAction } from "@/features/clubs/actions";

/** Campos em tema claro (assessorias e empresas): label real, erro acessível, alvo de toque >= 48px. */
const box = "mt-1.5 h-12 w-full border-2 border-black/25 bg-white px-3 text-base outline-none transition-colors focus:border-black aria-[invalid=true]:border-pink";

export function Input({ label, error, hint, name, ...rest }: React.InputHTMLAttributes<HTMLInputElement> & { label: string; error?: string; hint?: string; name: string }) {
  return (
    <div>
      <label htmlFor={name} className="text-sm font-bold">{label}</label>
      <input id={name} name={name} aria-invalid={!!error} aria-describedby={error ? `${name}-err` : hint ? `${name}-hint` : undefined} className={box} {...rest} />
      {error ? <p id={`${name}-err`} role="alert" className="mt-1 text-sm font-bold text-pink">{error}</p> : hint ? <p id={`${name}-hint`} className="mt-1 text-xs text-black/70">{hint}</p> : null}
    </div>
  );
}

export function Select({ label, error, name, children, ...rest }: React.SelectHTMLAttributes<HTMLSelectElement> & { label: string; error?: string; name: string }) {
  return (
    <div>
      <label htmlFor={name} className="text-sm font-bold">{label}</label>
      <select id={name} name={name} aria-invalid={!!error} className={box} {...rest}>{children}</select>
      {error && <p role="alert" className="mt-1 text-sm font-bold text-pink">{error}</p>}
    </div>
  );
}

export function TextArea({ label, name, hint, ...rest }: React.TextareaHTMLAttributes<HTMLTextAreaElement> & { label: string; name: string; hint?: string }) {
  return (
    <div>
      <label htmlFor={name} className="text-sm font-bold">{label}</label>
      <textarea id={name} name={name} rows={4} className="mt-1.5 w-full border-2 border-black/25 bg-white p-3 text-base outline-none focus:border-black" {...rest} />
      {hint && <p className="mt-1 text-xs text-black/70">{hint}</p>}
    </div>
  );
}

export function Toggle({ on, children, ...rest }: React.ButtonHTMLAttributes<HTMLButtonElement> & { on: boolean }) {
  return <button type="button" aria-pressed={on} className={`min-h-12 border-2 px-4 text-sm font-bold ${on ? "border-black bg-black text-white" : "border-black/25 bg-white hover:border-black"}`} {...rest}>{children}</button>;
}

export function Agree({ id, checked, onChange, children, error }: { id: string; checked: boolean; onChange: (v: boolean) => void; children: React.ReactNode; error?: string }) {
  return (
    <div>
      <label htmlFor={id} className="flex min-h-12 cursor-pointer items-start gap-3 text-sm">
        <input id={id} type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="mt-0.5 size-5 accent-black" aria-invalid={!!error} />
        <span>{children}</span>
      </label>
      {error && <p role="alert" className="ml-8 text-sm font-bold text-pink">{error}</p>}
    </div>
  );
}

export function Section({ n, title, lead, children }: { n: number; title: string; lead?: string; children: React.ReactNode }) {
  return (
    <fieldset className="border-2 border-black bg-white p-5 md:p-6">
      <legend className="flex items-center gap-3 bg-paper px-2">
        <span className="t-num grid size-9 place-items-center rounded-full bg-black font-black text-acid">{n}</span>
        <span className="text-xl font-black italic">{title}</span>
      </legend>
      {lead && <p className="mb-4 text-sm text-black/75">{lead}</p>}
      <div className="grid gap-4 md:grid-cols-2">{children}</div>
    </fieldset>
  );
}

export type CnpjCheck = { status: "ATIVA" | "NAO_ATIVA" | "NAO_ENCONTRADO" | "A_CONFERIR"; data: { razao_social: string; nome_fantasia: string | null; situacao: string; municipio: string | null; uf: string | null; atividade: string | null } | null } | null;

/** CNPJ opcional: máscara, confere os dígitos e consulta a base pública da Receita assim que o número fica completo. */
export function CnpjField({ value, onChange, error, onChecked, hint = "Não tem CNPJ? Tudo bem, pode deixar em branco. Com CNPJ ativo, sua assessoria ganha o selo “CNPJ verificado”." }: { value: string; onChange: (v: string) => void; error?: string; onChecked?: (c: CnpjCheck) => void; hint?: string }) {
  const [res, setRes] = useState<CnpjCheck>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const digits = normalizeCnpj(value);

  useEffect(() => {
    setRes(null); setMsg(null); onChecked?.(null);
    if (digits.length !== 14) return;
    if (!isValidCnpj(digits)) { setMsg("Esse CNPJ tem algum número errado. Confira."); return; }
    start(async () => {
      const r = await checkCnpjAction(digits);
      if (!r.ok) { setMsg(r.error); return; }
      setRes({ status: r.status, data: r.data }); onChecked?.({ status: r.status, data: r.data });
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [digits]);

  return (
    <div className="md:col-span-2">
      <Input label="CNPJ (opcional)" name="cnpj" inputMode="numeric" placeholder="00.000.000/0000-00" value={maskCnpj(value)} onChange={(e) => onChange(normalizeCnpj(e.target.value))}
        error={error ?? msg ?? undefined} hint={hint} />
      <div aria-live="polite">
        {pending && <p className="mt-2 flex items-center gap-2 text-sm"><LoaderCircle className="animate-spin" size={16} aria-hidden /> consultando a Receita Federal…</p>}
        {res && (
          <div className={`mt-3 border-2 p-4 ${res.status === "ATIVA" ? "border-black bg-acid/30" : "border-black bg-sun/40"}`}>
            {res.status === "ATIVA" && res.data ? (
              <>
                <p className="flex items-center gap-2 font-black"><BadgeCheck size={20} aria-hidden /> CNPJ ativo na Receita Federal</p>
                <p className="mt-1 text-sm"><strong>{res.data.razao_social}</strong>{res.data.nome_fantasia ? ` (${res.data.nome_fantasia})` : ""}</p>
                <p className="text-sm">{[res.data.municipio, res.data.uf].filter(Boolean).join(" · ")}{res.data.atividade ? ` · ${res.data.atividade}` : ""}</p>
              </>
            ) : (
              <p className="flex items-center gap-2 text-sm font-bold"><CircleAlert size={18} aria-hidden />
                {res.status === "NAO_ATIVA" ? `CNPJ encontrado, mas a situação é “${res.data?.situacao || "não ativa"}”. Você pode seguir; a equipe confere.`
                  : res.status === "NAO_ENCONTRADO" ? "Não achamos esse CNPJ na Receita. Confira os números ou deixe em branco."
                  : "Não deu para consultar a Receita agora. Pode seguir: a equipe confere depois."}
              </p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
