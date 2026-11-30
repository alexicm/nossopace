"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { gsap, useGSAP } from "@/lib/motion/gsap";
import { MQ } from "@/lib/motion/breakpoints";
import { BRAND } from "@/config/brand";
import { Logo } from "@/components/ui/Logo";
import { maskCpf } from "@/lib/cpf";
import { BRAZIL_UFS } from "@/features/territory/brazil-map";
import { Check, Chip, Field, Primary } from "./ui";
import { PhotoCropper } from "./PhotoCropper";
import { Issuance } from "./Issuance";
import {
  issueIdentityAction, requestCodeAction, saveAccountAction, saveIdentificationAction, saveLocationAction, saveSportsAction, skipPhotoAction, verifyCodeAction,
} from "./actions";
import type { IssuedIdentity } from "./service";

const STEPS = ["sua conta", "sua identificação", "de onde você corre", "sua fotografia", "seu perfil esportivo", "emissão"];

export interface OnboardingInitial {
  signedIn: boolean;
  step: number; // 1..6 (7 = emitida)
  fullName: string | null;
  issued: IssuedIdentity | null;
  hasPhoto: boolean;
}

export function Onboarding({ initial }: { initial: OnboardingInitial }) {
  const [step, setStep] = useState(initial.signedIn ? Math.min(initial.step, 6) : 1);
  const [signedIn, setSignedIn] = useState(initial.signedIn);
  const [issued, setIssued] = useState<IssuedIdentity | null>(initial.issued);
  const panel = useRef<HTMLDivElement>(null);
  const { contextSafe } = useGSAP({ scope: panel });

  const go = contextSafe((n: number) => {
    const mm = window.matchMedia(MQ.reduce).matches;
    if (mm || !panel.current) return setStep(n);
    gsap.to(panel.current, { autoAlpha: 0, x: -40, duration: 0.25, ease: "power2.in", onComplete: () => {
      setStep(n);
      requestAnimationFrame(() => {
        gsap.fromTo(panel.current, { autoAlpha: 0, x: 40 }, { autoAlpha: 1, x: 0, duration: 0.45, ease: "race" });
        panel.current?.querySelector<HTMLElement>("input, button")?.focus({ preventScroll: true });
      });
    } });
  });

  useEffect(() => {
    // Abandono: só um evento anônimo com a etapa (sem dados preenchidos).
    const onHide = () => { if (!issued && document.visibilityState === "hidden") navigator.sendBeacon?.("/api/analytics", JSON.stringify({ name: "registration_abandoned", props: { step } })); };
    document.addEventListener("visibilitychange", onHide);
    return () => document.removeEventListener("visibilitychange", onHide);
  }, [step, issued]);

  if (issued) return <Issuance id={issued} />;

  return (
    <div className="min-h-[100svh] bg-black text-white">
      <header className="grid-ed h-[var(--header-h)] items-center border-b border-white/10">
        <Link href="/" className="col-span-2" aria-label={`${BRAND.name}, voltar à página inicial`}><Logo tone="light" compact className="text-[20px]" /></Link>
        <p className="t-label col-span-2 text-right text-white/50 md:col-span-6 lg:col-span-10">meu primeiro registro · Meu Pace ID gratuito</p>
      </header>
      <div className="grid-ed gap-y-10 py-10 lg:py-16">
        <aside className="col-span-full lg:col-span-4">
          <ol className="flex gap-1 lg:flex-col lg:gap-0" aria-label="Etapas">
            {STEPS.map((s, i) => {
              const n = i + 1;
              const state = n < step ? "feito" : n === step ? "atual" : "pendente";
              return (
                <li key={s} aria-current={n === step ? "step" : undefined} className="flex-1 lg:flex lg:items-baseline lg:gap-4 lg:border-b lg:border-white/10 lg:py-3">
                  <span className={`block h-1 lg:hidden ${n <= step ? "bg-acid" : "bg-white/15"}`} />
                  <span className={`t-num hidden text-sm font-bold lg:inline ${n === step ? "text-acid" : "text-white/60"}`}>{String(n).padStart(2, "0")}</span>
                  <span className={`hidden text-lg font-black italic lg:inline ${n === step ? "text-white" : n < step ? "text-white/60" : "text-white/55"}`}>{s}</span>
                  <span className="sr-only">{`${s}: ${state}`}</span>
                </li>
              );
            })}
          </ol>
          <p className="mt-6 hidden font-serif text-white/50 lg:block">Seu progresso fica salvo na sua conta. Se parar no meio, é só entrar de novo para continuar.</p>
        </aside>
        <div ref={panel} className="col-span-full lg:col-span-7 lg:col-start-6">
          <p className="t-label text-acid">etapa {String(step).padStart(2, "0")} de 06</p>
          <h1 className="t-h1 mt-3">{STEPS[step - 1]}.</h1>
          <div className="mt-10">
            {step === 1 && <StepAccount signedIn={signedIn} fullName={initial.fullName} onSignedIn={(s) => { setSignedIn(true); if (s > 1) go(Math.min(s, 6)); }} onDone={() => go(2)} />}
            {step === 2 && <StepIdentification onDone={() => go(3)} />}
            {step === 3 && <StepLocation onDone={() => go(4)} />}
            {step === 4 && <StepPhoto onDone={() => go(5)} />}
            {step === 5 && <StepSports onDone={() => go(6)} />}
            {step === 6 && <StepIssue onIssued={setIssued} back={() => go(5)} />}
          </div>
        </div>
      </div>
    </div>
  );
}

function StepAccount({ signedIn, fullName, onSignedIn, onDone }: { signedIn: boolean; fullName: string | null; onSignedIn: (step: number) => void; onDone: () => void }) {
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [sent, setSent] = useState(false);
  const [devCode, setDevCode] = useState<string | undefined>();
  const [name, setName] = useState(fullName ?? "");
  const [c, setC] = useState({ terms: false, privacy: false, adult: false, marketing: false });
  const [err, setErr] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);

  async function send(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setErr({});
    const r = await requestCodeAction(email);
    setBusy(false);
    if (!r.ok) return setErr({ email: r.error });
    setSent(true); setDevCode(r.data?.devCode);
  }
  async function verify(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setErr({});
    const r = await verifyCodeAction(email, code);
    setBusy(false);
    if (!r.ok) return setErr({ code: r.error });
    onSignedIn(r.data!.step);
  }
  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setErr({});
    const r = await saveAccountAction({ fullName: name, acceptTerms: c.terms, acceptPrivacy: c.privacy, adult: c.adult, marketing: c.marketing });
    setBusy(false);
    if (!r.ok) return setErr({ [r.field ?? "form"]: r.error });
    onDone();
  }

  if (!signedIn && !sent) return (
    <form onSubmit={send} className="space-y-8" noValidate>
      <Field label="seu e-mail" name="email" type="email" autoComplete="email" inputMode="email" required value={email} onChange={(e) => setEmail(e.target.value)} error={err.email} hint="Enviamos um código de 6 dígitos para confirmar." />
      <Primary loading={busy}>Receber código</Primary>
      <p className="text-sm text-white/50">Já tem identidade? <Link href="/entrar" className="underline">Entrar</Link></p>
    </form>
  );
  if (!signedIn) return (
    <form onSubmit={verify} className="space-y-8" noValidate>
      {devCode && (
        <p role="status" className="border border-acid/50 p-3 text-sm text-acid">Modo demonstração (sem serviço de e-mail configurado): o código é <strong className="t-num">{devCode}</strong>.</p>
      )}
      <Field label={`código enviado para ${email}`} name="code" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))} error={err.code} className="max-w-xs [&_input]:t-num [&_input]:tracking-[0.4em]" />
      <div className="flex flex-wrap items-center gap-4"><Primary loading={busy}>Confirmar</Primary><button type="button" onClick={() => setSent(false)} className="min-h-12 text-sm text-white/60 underline">trocar e-mail</button></div>
    </form>
  );
  return (
    <form onSubmit={save} className="space-y-8" noValidate>
      <Field label="nome completo" name="fullName" autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} error={err.fullName} />
      <div className="space-y-2">
        <Check id="terms" checked={c.terms} onChange={(v) => setC({ ...c, terms: v })} error={err.acceptTerms} label={<>Li e aceito os <Link href="/termos" target="_blank" className="underline">termos de uso</Link>.</>} />
        <Check id="privacy" checked={c.privacy} onChange={(v) => setC({ ...c, privacy: v })} error={err.acceptPrivacy} label={<>Li e aceito a <Link href="/privacidade" target="_blank" className="underline">política de privacidade</Link>.</>} />
        <Check id="adult" checked={c.adult} onChange={(v) => setC({ ...c, adult: v })} error={err.adult} label="Tenho 18 anos ou mais." />
        <Check id="marketing" checked={c.marketing} onChange={(v) => setC({ ...c, marketing: v })} label="Quero receber novidades do movimento por e-mail (opcional)." />
      </div>
      {err.form && <p role="alert" className="text-pink">{err.form}</p>}
      <Primary loading={busy}>Continuar</Primary>
    </form>
  );
}

function StepIdentification({ onDone }: { onDone: () => void }) {
  const [v, setV] = useState({ cpf: "", birthDate: "", sportName: "" });
  const [err, setErr] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setErr({});
    const r = await saveIdentificationAction(v);
    setBusy(false);
    if (!r.ok) return setErr({ [r.field ?? "form"]: r.error });
    onDone();
  }
  return (
    <form onSubmit={submit} className="space-y-8" noValidate>
      <Field label="CPF" name="cpf" inputMode="numeric" autoComplete="off" value={v.cpf} onChange={(e) => setV({ ...v, cpf: maskCpf(e.target.value) })} error={err.cpf}
        hint="Usado só para evitar identidades duplicadas. Guardamos uma assinatura criptográfica, nunca o número em texto, e ele não aparece em lugar nenhum." />
      <Field label="data de nascimento" name="birthDate" type="date" autoComplete="bday" value={v.birthDate} onChange={(e) => setV({ ...v, birthDate: e.target.value })} error={err.birthDate} max={new Date().toISOString().slice(0, 10)} className="max-w-xs" />
      <Field label="nome esportivo (opcional)" name="sportName" maxLength={40} value={v.sportName} onChange={(e) => setV({ ...v, sportName: e.target.value })} hint="Como você quer aparecer na carteirinha e no ranking. Sem nome esportivo, usamos seu nome completo." />
      <p className="text-xs text-white/50">A validação do CPF confere os dígitos verificadores. Ela não comprova identidade civil.</p>
      {err.form && <p role="alert" className="text-pink">{err.form}</p>}
      <Primary loading={busy}>Continuar</Primary>
    </form>
  );
}

function StepLocation({ onDone }: { onDone: () => void }) {
  const [cep, setCep] = useState("");
  const [preview, setPreview] = useState<{ city: string; uf: string; region: string; ibge: number | null } | null>(null);
  const [manual, setManual] = useState(false);
  const [uf, setUf] = useState("");
  const [cities, setCities] = useState<Array<{ id: number; nome: string }>>([]);
  const [city, setCity] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const saved = sessionStorage.getItem("rz_cep");
    if (saved) { setCep(saved.replace(/^(\d{5})(\d)/, "$1-$2")); void look(saved); }
  }, []); // eslint-disable-line

  async function look(raw = cep) {
    const d = raw.replace(/\D/g, "");
    if (d.length !== 8) return;
    setErr(null); setPreview(null);
    const r = await fetch(`/api/cep/${d}`);
    if (!r.ok) { setErr(r.status === 503 ? "O serviço de CEP não respondeu. Escolha a cidade manualmente." : "CEP não encontrado. Confira ou escolha a cidade."); return; }
    setPreview(await r.json());
  }
  useEffect(() => {
    if (!uf) return;
    setCities([]); setCity("");
    fetch(`/api/municipios/${uf}`).then((r) => (r.ok ? r.json() : [])).then(setCities).catch(() => setCities([]));
  }, [uf]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setErr(null);
    const sel = cities.find((c) => c.nome === city);
    const r = manual ? await saveLocationAction({ mode: "manual", uf, city, ibge: sel?.id }) : await saveLocationAction({ mode: "cep", cep });
    setBusy(false);
    if (!r.ok) return setErr(r.error);
    onDone();
  }

  return (
    <form onSubmit={submit} className="space-y-8" noValidate>
      {!manual ? (
        <>
          <Field label="CEP" name="cep" inputMode="numeric" autoComplete="postal-code" value={cep} maxLength={9}
            onChange={(e) => { const v = e.target.value.replace(/\D/g, "").replace(/^(\d{5})(\d)/, "$1-$2").slice(0, 9); setCep(v); if (v.length === 9) void look(v); }}
            hint="Só usamos cidade, estado e região. Não pedimos endereço nem número." className="max-w-xs" />
          {preview && (
            <div aria-live="polite" className="border-l-4 border-acid pl-4">
              <p className="text-3xl font-black italic">{preview.city.toLowerCase()} · {preview.uf.toLowerCase()}</p>
              <p className="mt-1 text-sm text-white/60">região {preview.region} · IBGE {preview.ibge ?? "—"}</p>
            </div>
          )}
          <button type="button" onClick={() => setManual(true)} className="min-h-12 text-sm text-white/60 underline">a cidade está errada ou não sei o CEP</button>
        </>
      ) : (
        <>
          <div>
            <label htmlFor="uf" className="t-label block text-white/60">estado</label>
            <select id="uf" value={uf} onChange={(e) => setUf(e.target.value)} className="mt-2 h-14 w-full max-w-xs border-b-2 border-white/30 bg-black text-xl font-bold">
              <option value="">selecione</option>
              {[...BRAZIL_UFS].sort((a, b) => a.nome.localeCompare(b.nome)).map((u) => <option key={u.uf} value={u.uf}>{u.nome}</option>)}
            </select>
          </div>
          <div>
            <label htmlFor="city" className="t-label block text-white/60">cidade</label>
            <input id="city" list="cities" value={city} onChange={(e) => setCity(e.target.value)} disabled={!uf} className="mt-2 h-14 w-full border-b-2 border-white/30 bg-transparent text-xl font-bold outline-none focus:border-acid disabled:opacity-40" />
            <datalist id="cities">{cities.map((c) => <option key={c.id} value={c.nome} />)}</datalist>
            {uf && !cities.length && <p className="mt-2 text-xs text-white/50">Lista do IBGE indisponível no momento: digite o nome da cidade.</p>}
          </div>
          <button type="button" onClick={() => setManual(false)} className="min-h-12 text-sm text-white/60 underline">usar CEP</button>
        </>
      )}
      {err && <p role="alert" className="text-pink">{err}</p>}
      <Primary loading={busy} disabled={manual ? !uf || city.length < 2 : !preview}>Continuar</Primary>
    </form>
  );
}

function StepPhoto({ onDone }: { onDone: () => void }) {
  const [file, setFile] = useState<File | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  async function upload(blob: Blob) {
    setBusy(true); setErr(null);
    const fd = new FormData();
    fd.append("photo", blob, "foto.jpg");
    const r = await fetch("/api/photo", { method: "POST", body: fd });
    setBusy(false);
    if (!r.ok) return setErr(r.status === 415 ? "Formato não aceito. Use JPG, PNG ou WebP." : r.status === 413 ? "Arquivo muito grande (máx. 5 MB)." : "Não foi possível enviar. Tente de novo.");
    onDone();
  }
  async function skip() {
    setBusy(true);
    await skipPhotoAction();
    setBusy(false);
    onDone();
  }
  if (file) return <><PhotoCropper file={file} onCancel={() => setFile(null)} onConfirm={upload} busy={busy} />{err && <p role="alert" className="mt-4 text-center text-pink">{err}</p>}</>;
  return (
    <div className="space-y-6">
      <p className="t-lead text-white/75">A mesma foto aparece na carteirinha e, se você autorizar, no seu perfil público.</p>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="flex h-32 cursor-pointer flex-col justify-end border border-white/30 p-4 font-bold hover:border-acid focus-within:border-acid">
          <span className="t-label text-white/50">galeria</span>Enviar uma foto
          <input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={(e) => e.target.files?.[0] && setFile(e.target.files[0])} />
        </label>
        <label className="flex h-32 cursor-pointer flex-col justify-end border border-white/30 p-4 font-bold hover:border-acid focus-within:border-acid">
          <span className="t-label text-white/50">câmera</span>Tirar uma foto agora
          <input type="file" accept="image/*" capture="user" className="sr-only" onChange={(e) => e.target.files?.[0] && setFile(e.target.files[0])} />
        </label>
      </div>
      <button type="button" onClick={skip} disabled={busy} className="min-h-12 text-sm text-white/60 underline">Pular por agora (dá para adicionar depois)</button>
    </div>
  );
}

const DIST = [["5K", "5 km"], ["10K", "10 km"], ["21K", "21 km"], ["42K", "42 km"], ["OUTRAS", "outras"]] as const;
const LEVELS = [["INICIANTE", "iniciante"], ["INTERMEDIARIO", "intermediário"], ["AVANCADO", "avançado"], ["ELITE", "elite"]] as const;
const GOALS = [["SAUDE", "saúde e rotina"], ["PRIMEIRA_PROVA", "primeira prova"], ["BAIXAR_TEMPO", "baixar meu tempo"], ["MARATONA", "completar uma maratona"], ["COMUNIDADE", "correr em grupo"], ["COMPETIR", "competir"]] as const;

function StepSports({ onDone }: { onDone: () => void }) {
  const [d, setD] = useState<string[]>([]);
  const [lvl, setLvl] = useState<string>("");
  const [g, setG] = useState<string[]>([]);
  const [club, setClub] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const toggle = (arr: string[], v: string) => (arr.includes(v) ? arr.filter((x) => x !== v) : [...arr, v]);
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!lvl) return setErr("Escolha seu nível de experiência.");
    setBusy(true); setErr(null);
    const r = await saveSportsAction({ distances: d, experience: lvl, goals: g, club });
    setBusy(false);
    if (!r.ok) return setErr(r.error);
    onDone();
  }
  return (
    <form onSubmit={submit} className="space-y-10" noValidate>
      <fieldset><legend className="t-label text-white/60">distâncias que você corre</legend><div className="mt-3 flex flex-wrap gap-2">{DIST.map(([k, l]) => <Chip key={k} on={d.includes(k)} onClick={() => setD(toggle(d, k))}>{l}</Chip>)}</div></fieldset>
      <fieldset><legend className="t-label text-white/60">nível de experiência</legend><div className="mt-3 flex flex-wrap gap-2">{LEVELS.map(([k, l]) => <Chip key={k} on={lvl === k} onClick={() => setLvl(k)}>{l}</Chip>)}</div></fieldset>
      <fieldset><legend className="t-label text-white/60">objetivos</legend><div className="mt-3 flex flex-wrap gap-2">{GOALS.map(([k, l]) => <Chip key={k} on={g.includes(k)} onClick={() => setG(toggle(g, k))}>{l}</Chip>)}</div></fieldset>
      <Field label="assessoria ou clube (opcional)" name="club" maxLength={80} value={club} onChange={(e) => setClub(e.target.value)} />
      <p className="text-xs text-white/50">Categoria e dados de ranking podem ser completados depois.</p>
      {err && <p role="alert" className="text-pink">{err}</p>}
      <Primary loading={busy}>Continuar</Primary>
    </form>
  );
}

function StepIssue({ onIssued, back }: { onIssued: (i: IssuedIdentity) => void; back: () => void }) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  async function issue() {
    setBusy(true); setErr(null);
    const r = await issueIdentityAction();
    setBusy(false);
    if (!r.ok) return setErr(r.error);
    onIssued(r.data!);
  }
  return (
    <div className="space-y-8">
      <p className="t-lead text-white/80">Vamos gerar seu número de registro esportivo permanente, criar seu perfil, suas pastas de arquivo e sua carteirinha digital.</p>
      <ul className="space-y-2 text-white/70">
        <li>— número público independente do CPF</li>
        <li>— QR code de verificação com token revogável</li>
        <li>— perfil privado por padrão (você decide o que publicar)</li>
      </ul>
      {err && <p role="alert" className="text-pink">{err}</p>}
      <div className="flex flex-wrap items-center gap-4">
        <Primary onClick={issue} loading={busy}>Emitir minha identidade</Primary>
        <button type="button" onClick={back} className="min-h-12 text-sm text-white/60 underline">voltar</button>
      </div>
    </div>
  );
}
