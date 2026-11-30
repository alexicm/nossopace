"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { FileUp } from "lucide-react";
import { previewImportAction, runImportAction, type PreviewResult } from "./race-actions";

type Field = { key: string; label: string };

/**
 * Importar resultados por arquivo (CSV, XLSX, JSON) em 3 passos: arquivo → colunas → importar.
 * Usa o mesmo motor da linha de comando (adaptador declarativo "file-table"). A corrida entra FORA do ranking.
 */
export function ImportWizard({ fields, disabled }: { fields: Field[]; disabled: boolean }) {
  const router = useRouter();
  const [file, setFile] = useState<File | null>(null);
  const [delimiter, setDelimiter] = useState("");
  const [prev, setPrev] = useState<Extract<PreviewResult, { ok: true }> | null>(null);
  const [map, setMap] = useState<Record<string, string>>({});
  const [ev, setEv] = useState({ eventName: "", year: String(new Date().getFullYear()), eventDate: "", city: "", state: "", timingCompany: "", authorization: "" });
  const [dist, setDist] = useState<{ mode: "column" | "fixed"; value: string }>({ mode: "fixed", value: "" });
  const [err, setErr] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const inp = "mt-1 h-11 w-full rounded-lg border border-black/15 bg-white px-2";

  const preview = () => start(async () => {
    if (!file) return;
    const fd = new FormData(); fd.set("file", file); fd.set("delimiter", delimiter);
    const r = await previewImportAction(fd);
    if (!r.ok) { setErr(r.error); setPrev(null); return; }
    setErr(null); setPrev(r); setMap(r.guess);
    if (r.guess.distanceLabel) setDist({ mode: "column", value: r.guess.distanceLabel });
  });

  const run = () => start(async () => {
    if (!file || !prev) return;
    const columns = Object.fromEntries(Object.entries(map).filter(([k, v]) => v && k !== "distanceLabel"));
    const config = {
      kind: "file-table", configVersion: 1, sourceId: "manual_upload", format: prev.format,
      csv: prev.format === "csv" ? { delimiter: delimiter || undefined, encoding: "utf-8" } : undefined, headerRow: 1,
      event: { eventName: ev.eventName, year: Number(ev.year), eventDate: ev.eventDate || null, city: ev.city || null, state: ev.state ? ev.state.toUpperCase() : null, timingCompany: ev.timingCompany || null },
      distance: dist.mode === "column" ? { column: dist.value } : { fixed: dist.value },
      columns, authorization: ev.authorization,
    };
    const fd = new FormData(); fd.set("file", file); fd.set("config", JSON.stringify(config));
    const r = await runImportAction(fd);
    if (!r.ok) { setErr(r.error); return; }
    router.push(`/admin/corridas/importacoes/${r.jobId}`);
  });

  const ready = prev && ev.eventName.trim().length >= 3 && ev.authorization.trim().length >= 3 && map.athleteName && dist.value && (map.officialTime || map.grossTime || map.netTime || map.reportedTime);

  return (
    <div className="space-y-6">
      <section className="rounded-xl border border-black/10 bg-white p-5">
        <h2 className="flex items-center gap-2 text-[15px] font-semibold"><span className="grid size-7 place-items-center rounded-full bg-black/[0.06] text-sm text-black/70">1</span> o arquivo.</h2>
        <p className="mt-1 text-sm">CSV, planilha (XLSX) ou JSON, até 8 MB. Use só arquivos que a organização ou a cronometragem autorizou.</p>
        <div className="mt-3 flex flex-wrap items-end gap-3">
          <label className="flex h-12 cursor-pointer items-center gap-2 rounded-lg border border-dashed border-black/30 px-4 font-bold"><FileUp size={20} aria-hidden />{file ? file.name : "escolher arquivo"}
            <input type="file" accept=".csv,.xlsx,.json,text/csv" className="sr-only" disabled={disabled} onChange={(e) => { setFile(e.target.files?.[0] ?? null); setPrev(null); }} /></label>
          <label><span className="text-xs font-medium text-black/60">separador (CSV)</span><select value={delimiter} onChange={(e) => setDelimiter(e.target.value)} className="rounded-lg mt-1 block h-11 rounded-lg border border-black/15 px-2"><option value="">descobrir sozinho</option><option value=",">vírgula</option><option value=";">ponto e vírgula</option><option value="	">tab</option></select></label>
          <button type="button" onClick={preview} disabled={disabled || !file || pending} className="h-12 rounded-lg bg-black px-5 font-bold text-white disabled:opacity-40">{pending && !prev ? "lendo…" : "ler arquivo"}</button>
        </div>
      </section>

      {prev && (
        <>
          <section className="rounded-xl border border-black/10 bg-white p-5">
            <h2 className="flex items-center gap-2 text-[15px] font-semibold"><span className="grid size-7 place-items-center rounded-full bg-black/[0.06] text-sm text-black/70">2</span> as colunas.</h2>
            <p className="mt-1 text-sm">Achamos <strong>{prev.total.toLocaleString("pt-BR")} linhas</strong>. Já adivinhamos algumas colunas: confira. Obrigatórios: <strong>nome</strong>, <strong>distância</strong> e <strong>um tempo</strong>.</p>
            <div className="mt-4 grid gap-3 md:grid-cols-3">
              {fields.filter((f) => f.key !== "distanceLabel").map((f) => (
                <label key={f.key}><span className="text-sm font-bold">{f.label}</span>
                  <select value={map[f.key] ?? ""} onChange={(e) => setMap({ ...map, [f.key]: e.target.value })} className={inp}><option value="">—</option>{prev.headers.map((h) => <option key={h} value={h}>{h}</option>)}</select></label>
              ))}
              <div className="md:col-span-3 grid gap-3 border-t border-black/10 pt-3 md:grid-cols-3">
                <label><span className="text-sm font-bold">distância vem de…</span><select value={dist.mode} onChange={(e) => setDist({ mode: e.target.value as "column" | "fixed", value: "" })} className={inp}><option value="fixed">um valor só (arquivo de uma distância)</option><option value="column">uma coluna do arquivo</option></select></label>
                {dist.mode === "column"
                  ? <label><span className="text-sm font-bold">coluna da distância</span><select value={dist.value} onChange={(e) => setDist({ ...dist, value: e.target.value })} className={inp}><option value="">—</option>{prev.headers.map((h) => <option key={h} value={h}>{h}</option>)}</select></label>
                  : <label><span className="text-sm font-bold">qual distância?</span><input value={dist.value} onChange={(e) => setDist({ ...dist, value: e.target.value })} placeholder="ex.: 10K, 21K, 42K" className={inp} /></label>}
              </div>
            </div>
            <div className="mt-4 overflow-x-auto"><table className="w-full min-w-[600px] text-left text-xs"><caption className="sr-only">Primeiras linhas do arquivo</caption>
              <thead><tr>{prev.headers.map((h) => <th key={h} className="border-b border-black/10 px-2 py-1 font-mono">{h}</th>)}</tr></thead>
              <tbody>{prev.sample.map((r, i) => <tr key={i} className="border-b border-black/10">{prev.headers.map((h) => <td key={h} className="px-2 py-1">{r[h]}</td>)}</tr>)}</tbody></table></div>
          </section>

          <section className="rounded-xl border border-black/10 bg-white p-5">
            <h2 className="flex items-center gap-2 text-[15px] font-semibold"><span className="grid size-7 place-items-center rounded-full bg-black/[0.06] text-sm text-black/70">3</span> a corrida.</h2>
            <div className="mt-3 grid gap-3 md:grid-cols-3">
              <label className="md:col-span-2"><span className="text-sm font-bold">Nome da corrida</span><input value={ev.eventName} onChange={(e) => setEv({ ...ev, eventName: e.target.value })} className={inp} /></label>
              <label><span className="text-sm font-bold">Ano</span><input type="number" value={ev.year} onChange={(e) => setEv({ ...ev, year: e.target.value })} className={inp} /></label>
              <label><span className="text-sm font-bold">Data</span><input type="date" value={ev.eventDate} onChange={(e) => setEv({ ...ev, eventDate: e.target.value })} className={inp} /></label>
              <label><span className="text-sm font-bold">Cidade</span><input value={ev.city} onChange={(e) => setEv({ ...ev, city: e.target.value })} className={inp} /></label>
              <label><span className="text-sm font-bold">Estado (UF)</span><input maxLength={2} value={ev.state} onChange={(e) => setEv({ ...ev, state: e.target.value })} className={inp} /></label>
              <label><span className="text-sm font-bold">Cronometragem</span><input value={ev.timingCompany} onChange={(e) => setEv({ ...ev, timingCompany: e.target.value })} className={inp} /></label>
              <label className="md:col-span-2"><span className="text-sm font-bold">Como conseguimos este arquivo (autorização)</span><input value={ev.authorization} onChange={(e) => setEv({ ...ev, authorization: e.target.value })} placeholder="ex.: enviado pela cronometragem por e-mail em 30/11" className={inp} /></label>
            </div>
            {err && <p role="alert" className="mt-3 font-bold text-pink">{err}</p>}
            <button type="button" onClick={run} disabled={disabled || !ready || pending} className="mt-4 h-12 bg-black px-6 font-bold text-white disabled:opacity-40">{pending ? "importando…" : `importar ${prev.total.toLocaleString("pt-BR")} linhas`}</button>
            <p className="mt-2 text-xs text-black/70">A corrida entra fora do ranking. Depois de conferir, publique na página dela.</p>
          </section>
        </>
      )}
      {err && !prev && <p role="alert" className="font-bold text-pink">{err}</p>}
    </div>
  );
}
