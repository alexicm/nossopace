"use client";
import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ImagePlus, Sparkles, X } from "lucide-react";
import { extractRacesAction, saveFeaturedAction } from "./featured-actions";
import type { ExtractedRace } from "./featured";

const SCOPES = [["NACIONAL", "Brasil todo"], ["REGIONAL", "Uma região"], ["ESTADUAL", "Um estado"], ["MUNICIPAL", "Uma cidade"]] as const;
const REGIONS = ["Norte", "Nordeste", "Centro-Oeste", "Sudeste", "Sul"];
const UFS = ["AC","AL","AM","AP","BA","CE","DF","ES","GO","MA","MG","MS","MT","PA","PB","PE","PI","PR","RJ","RN","RO","RR","RS","SC","SE","SP","TO"];
const MONTHS = ["janeiro","fevereiro","março","abril","maio","junho","julho","agosto","setembro","outubro","novembro","dezembro"];
const DISTS = [["5K", "5 km"], ["10K", "10 km"], ["15K", "15 km"], ["21K", "21 km"], ["42K", "42 km"], ["ULTRA", "ultra"], ["KIDS", "kids"], ["OUTRA", "outra"]] as const;
const inp = "mt-1 h-10 w-full rounded-lg border border-black/15 bg-white px-2.5 text-sm outline-none focus:border-black/40";
const lab = "text-xs font-medium text-black/60";

export type FeaturedValues = {
  title: string; highlight: "ANO" | "MES"; year: number; month: number | null; scope: string; region: string | null; uf: string | null; city: string | null;
  eventDate: string | null; distances: string[]; organizer: string | null; registrationUrl: string | null; website: string | null; description: string | null; status: string;
};

function Seg<T extends string>({ value, options, onChange, disabled, label }: { value: T; options: readonly (readonly [T, string])[]; onChange: (v: T) => void; disabled?: boolean; label: string }) {
  return (
    <div role="radiogroup" aria-label={label} className="mt-1 inline-flex flex-wrap rounded-lg border border-black/15 bg-white p-0.5">
      {options.map(([k, l]) => (
        <button key={k} type="button" role="radio" aria-checked={value === k} disabled={disabled} onClick={() => onChange(k)}
          className={`h-8 rounded-md px-3 text-sm ${value === k ? "bg-black text-white" : "text-black/70 hover:bg-black/[0.04]"}`}>{l}</button>
      ))}
    </div>
  );
}

/** Formulário de uma prova em destaque (manual, edição ou confirmação do que a IA leu). */
export function FeaturedEditor({ initial, id, intakeId, disabled, confidence, onSaved, onDiscard }: {
  initial: FeaturedValues; id?: string; intakeId?: string | null; disabled: boolean; confidence?: number; onSaved?: () => void; onDiscard?: () => void;
}) {
  const router = useRouter();
  const [v, setV] = useState<FeaturedValues>(initial);
  const [err, setErr] = useState<{ field?: string; msg: string } | null>(null);
  const [saved, setSaved] = useState(false);
  const [pending, start] = useTransition();
  const set = <K extends keyof FeaturedValues>(k: K, val: FeaturedValues[K]) => setV({ ...v, [k]: val });
  const fe = (f: string) => (err?.field === f ? <p role="alert" className="mt-1 text-xs text-red-700">{err.msg}</p> : null);

  if (saved) return <p className="rounded-xl border border-emerald-600/20 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">Salva: <strong>{v.title}</strong> ({v.status === "PUBLICADA" ? "publicada" : "rascunho"}).</p>;

  const save = (status: string) => start(async () => {
    const r = await saveFeaturedAction({ ...v, status }, id, intakeId ?? null);
    if (!r.ok) { setErr({ field: r.field, msg: r.error }); return; }
    setErr(null); setSaved(!id); onSaved?.(); router.refresh();
  });

  return (
    <div className="rounded-xl border border-black/10 bg-white p-5">
      {confidence !== undefined && (
        <p className={`mb-3 inline-flex rounded-md px-2 py-0.5 text-[11px] font-medium ring-1 ring-inset ${confidence >= 0.75 ? "bg-emerald-50 text-emerald-800 ring-emerald-600/20" : "bg-amber-50 text-amber-800 ring-amber-600/25"}`}>
          IA: {confidence >= 0.75 ? "dados claros" : "confira com atenção"} ({Math.round(confidence * 100)}%)
        </p>
      )}
      <div className="grid gap-4 md:grid-cols-2">
        <label className="md:col-span-2"><span className={lab}>Nome da prova</span><input value={v.title} onChange={(e) => set("title", e.target.value)} disabled={disabled} className={inp} />{fe("title")}</label>
        <div><span className={lab}>Destaque</span><br /><Seg label="Destaque" value={v.highlight} options={[["ANO", "Prova do ano"], ["MES", "Prova do mês"]] as const} onChange={(x) => set("highlight", x)} disabled={disabled} /></div>
        <div className="flex gap-3">
          <label className="w-24"><span className={lab}>Ano</span><input type="number" value={v.year} onChange={(e) => set("year", Number(e.target.value))} disabled={disabled} className={inp} /></label>
          {v.highlight === "MES" && <label className="flex-1"><span className={lab}>Mês</span><select value={v.month ?? ""} onChange={(e) => set("month", e.target.value ? Number(e.target.value) : null)} disabled={disabled} className={inp}><option value="">escolha</option>{MONTHS.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}</select>{fe("month")}</label>}
        </div>
        <div className="md:col-span-2"><span className={lab}>Onde a prova acontece</span><br /><Seg label="Alcance" value={v.scope} options={SCOPES} onChange={(x) => set("scope", x)} disabled={disabled} /></div>
        {v.scope === "REGIONAL" && <label><span className={lab}>Região</span><select value={v.region ?? ""} onChange={(e) => set("region", e.target.value || null)} disabled={disabled} className={inp}><option value="">escolha</option>{REGIONS.map((r) => <option key={r}>{r}</option>)}</select>{fe("region")}</label>}
        {(v.scope === "ESTADUAL" || v.scope === "MUNICIPAL") && <label><span className={lab}>Estado</span><select value={v.uf ?? ""} onChange={(e) => set("uf", e.target.value || null)} disabled={disabled} className={inp}><option value="">escolha</option>{UFS.map((u) => <option key={u}>{u}</option>)}</select>{fe("uf")}</label>}
        {v.scope === "MUNICIPAL" && <label><span className={lab}>Cidade</span><input value={v.city ?? ""} onChange={(e) => set("city", e.target.value)} disabled={disabled} className={inp} />{fe("city")}</label>}
        <label><span className={lab}>Data (se confirmada)</span><input type="date" value={v.eventDate ?? ""} onChange={(e) => set("eventDate", e.target.value || null)} disabled={disabled} className={inp} />{fe("eventDate")}</label>
        <div className="md:col-span-2"><span className={lab}>Distâncias</span>
          <div className="mt-1 flex flex-wrap gap-1.5">{DISTS.map(([k, l]) => { const on = v.distances.includes(k); return <button key={k} type="button" aria-pressed={on} disabled={disabled} onClick={() => set("distances", on ? v.distances.filter((x) => x !== k) : [...v.distances, k])} className={`h-8 rounded-md border px-2.5 text-sm ${on ? "border-black bg-black text-white" : "border-black/15 bg-white text-black/70"}`}>{l}</button>; })}</div></div>
        <label><span className={lab}>Organização</span><input value={v.organizer ?? ""} onChange={(e) => set("organizer", e.target.value)} disabled={disabled} className={inp} /></label>
        <label><span className={lab}>Link de inscrição</span><input value={v.registrationUrl ?? ""} onChange={(e) => set("registrationUrl", e.target.value)} disabled={disabled} placeholder="https://" className={inp} /></label>
        <label className="md:col-span-2"><span className={lab}>Descrição curta</span><textarea value={v.description ?? ""} onChange={(e) => set("description", e.target.value)} disabled={disabled} rows={2} className="mt-1 w-full rounded-lg border border-black/15 p-2.5 text-sm" /></label>
      </div>
      {err && !err.field && <p role="alert" className="mt-3 text-sm text-red-700">{err.msg}</p>}
      <div className="mt-4 flex flex-wrap gap-2">
        <button type="button" onClick={() => save("PUBLICADA")} disabled={disabled || pending} className="h-10 rounded-lg bg-black px-4 text-sm font-semibold text-white disabled:opacity-40">{pending ? "salvando…" : "salvar e publicar"}</button>
        <button type="button" onClick={() => save("RASCUNHO")} disabled={disabled || pending} className="h-10 rounded-lg border border-black/15 bg-white px-4 text-sm font-semibold disabled:opacity-40">salvar como rascunho</button>
        {onDiscard && <button type="button" onClick={onDiscard} className="h-10 rounded-lg px-3 text-sm text-black/60 hover:bg-black/[0.04]">descartar</button>}
      </div>
    </div>
  );
}

const fromAi = (r: ExtractedRace, year: number): FeaturedValues => ({
  title: r.title, highlight: r.suggested_highlight, year: r.event_date ? Number(r.event_date.slice(0, 4)) : year,
  month: r.suggested_highlight === "MES" && r.event_date ? Number(r.event_date.slice(5, 7)) : null,
  scope: r.scope, region: r.region, uf: r.uf, city: r.city, eventDate: r.event_date, distances: r.distances, organizer: r.organizer,
  registrationUrl: r.registration_url, website: r.website, description: r.description, status: "RASCUNHO",
});

/** Campo único: cole texto e imagens (ou anexe fotos/PDF); a IA organiza as provas para você conferir e salvar. */
export function AiIntake({ year, disabled, aiReady }: { year: number; disabled: boolean; aiReady: boolean }) {
  const [text, setText] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [res, setRes] = useState<{ intakeId: string; races: ExtractedRace[]; notes: string } | null>(null);
  const [gone, setGone] = useState<number[]>([]);
  const [err, setErr] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const input = useRef<HTMLInputElement>(null);
  const add = (list: FileList | File[]) => setFiles((f) => [...f, ...Array.from(list)].slice(0, 10));

  const read = () => start(async () => {
    const fd = new FormData(); fd.set("text", text); fd.set("year", String(year));
    files.forEach((f) => fd.append("files", f));
    const r = await extractRacesAction(fd);
    if (!r.ok) { setErr(r.error); setRes(null); return; }
    setErr(null); setRes(r); setGone([]);
  });

  return (
    <section className="space-y-4">
      <div className="rounded-xl border border-black/10 bg-white p-5">
        <div className="flex items-center gap-2"><Sparkles size={18} aria-hidden /><h2 className="text-[15px] font-semibold">Cadastrar com IA</h2></div>
        <p className="mt-1 text-sm text-black/60">Cole aqui tudo o que tiver: texto do site, e-mail da organização, prints e flyers (cole a imagem com Ctrl/Cmd+V) ou anexe fotos e PDF. A IA separa cada prova e preenche o formulário; você confere e salva.</p>
        {!aiReady && <p className="mt-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900">A IA ainda não está configurada neste ambiente.</p>}
        <label className="sr-only" htmlFor="ai-text">Texto e imagens para a IA ler</label>
        <textarea id="ai-text" value={text} onChange={(e) => setText(e.target.value)} disabled={disabled || !aiReady} rows={7}
          onPaste={(e) => { const imgs = Array.from(e.clipboardData.files).filter((f) => f.type.startsWith("image/")); if (imgs.length) { e.preventDefault(); add(imgs); } }}
          onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); add(e.dataTransfer.files); }}
          placeholder="Ex.: 'Maratona de Fortaleza 2027 · 14/06 · 5, 10, 21 e 42 km · inscrições em …' ou arraste flyers para cá"
          className="mt-3 w-full rounded-lg border border-black/15 p-3 text-sm outline-none focus:border-black/40" />
        {files.length > 0 && (
          <ul className="mt-2 flex flex-wrap gap-2">{files.map((f, i) => (
            <li key={i} className="flex items-center gap-1.5 rounded-md border border-black/10 bg-black/[0.03] px-2 py-1 text-xs">{f.name}<button type="button" aria-label={`tirar ${f.name}`} onClick={() => setFiles(files.filter((_, k) => k !== i))}><X size={14} /></button></li>
          ))}</ul>
        )}
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <button type="button" onClick={() => input.current?.click()} disabled={disabled || !aiReady} className="flex h-10 items-center gap-2 rounded-lg border border-black/15 bg-white px-3 text-sm disabled:opacity-40"><ImagePlus size={16} aria-hidden /> anexar fotos ou PDF</button>
          <input ref={input} type="file" multiple aria-label="Anexar fotos ou PDF" accept="image/jpeg,image/png,image/webp,application/pdf" className="sr-only" onChange={(e) => e.target.files && add(e.target.files)} />
          <button type="button" onClick={read} disabled={disabled || !aiReady || pending || (!text.trim() && !files.length)} className="flex h-10 items-center gap-2 rounded-lg bg-black px-4 text-sm font-semibold text-white disabled:opacity-40"><Sparkles size={16} aria-hidden />{pending ? "lendo… (pode levar até 1 minuto)" : "ler com IA"}</button>
        </div>
        {err && <p role="alert" className="mt-3 text-sm text-red-700">{err}</p>}
      </div>
      {res && (
        <div className="space-y-3">
          <p className="text-sm text-black/70"><strong>{res.races.length}</strong> prova(s) encontrada(s).{res.notes ? ` Observação da IA: ${res.notes}` : ""}</p>
          {res.races.map((r, i) => gone.includes(i) ? null : (
            <FeaturedEditor key={`${res.intakeId}-${i}`} initial={fromAi(r, year)} intakeId={res.intakeId} disabled={disabled} confidence={r.confidence} onDiscard={() => setGone([...gone, i])} />
          ))}
        </div>
      )}
    </section>
  );
}
