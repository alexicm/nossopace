"use client";
import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { BRAND } from "@/config/brand";
import { Logo } from "@/components/ui/Logo";
import { Field, Primary } from "@/features/onboarding/ui";
import { requestCodeAction, verifyCodeAction } from "@/features/onboarding/actions";

/** Entrar / recuperar acesso: o mesmo código por e-mail (não há senha para esquecer). */
export function SignIn() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [sent, setSent] = useState(false);
  const [dev, setDev] = useState<string>();
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  return (
    <div className="grid min-h-[100svh] bg-black text-white lg:grid-cols-2">
      <div className="flex flex-col justify-between p-[var(--margin)]">
        <Link href="/" aria-label={`${BRAND.name}, página inicial`}><Logo tone="light" className="text-[22px]" /></Link>
        <p className="t-mega hidden lg:block">o movimento é nosso.</p>
      </div>
      <div className="flex flex-col justify-center p-[var(--margin)]">
        <h1 className="t-h1">entrar.</h1>
        <p className="t-lead mt-4 text-white/70">Sem senha: enviamos um código para o seu e-mail. Também serve para recuperar o acesso.</p>
        <form className="mt-10 max-w-md space-y-8" noValidate onSubmit={async (e) => {
          e.preventDefault(); setBusy(true); setErr(null);
          if (!sent) { const r = await requestCodeAction(email); setBusy(false); if (!r.ok) return setErr(r.error); setSent(true); setDev(r.data?.devCode); return; }
          const r = await verifyCodeAction(email, code); setBusy(false);
          if (!r.ok) return setErr(r.error);
          router.push(r.data!.status === "ACTIVE" ? "/minha-conta" : "/cadastro"); router.refresh();
        }}>
          {!sent ? (
            <Field label="e-mail" name="email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} error={err ?? undefined} />
          ) : (
            <>
              {dev && <p role="status" className="border border-acid/50 p-3 text-sm text-acid">Modo demonstração: o código é <strong className="t-num">{dev}</strong>.</p>}
              <Field label={`código enviado para ${email}`} name="code" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))} error={err ?? undefined} />
            </>
          )}
          <Primary loading={busy}>{sent ? "Entrar" : "Receber código"}</Primary>
          <p className="text-sm text-white/50">Ainda não tem identidade? <Link href="/cadastro" className="underline">Criar gratuitamente</Link></p>
        </form>
      </div>
    </div>
  );
}
