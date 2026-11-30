import { EDITION_STATUS } from "./races";
import { saveEditionAction } from "./race-actions";

const UFS = ["AC","AL","AM","AP","BA","CE","DF","ES","GO","MA","MG","MS","MT","PA","PB","PE","PI","PR","RJ","RN","RO","RR","RS","SC","SE","SP","TO"];
const inp = "mt-1 h-11 w-full rounded-lg border border-black/15 bg-white px-2";

/** Formulário de corrida/edição (servidor). Sem data confirmada? deixe em branco: o site mostra "data a confirmar". */
export function EditionForm({ e, disabled }: { e?: Record<string, unknown>; disabled: boolean }) {
  const v = (k: string) => (e?.[k] == null ? "" : String(e[k]));
  return (
    <form action={saveEditionAction} className="grid gap-4 rounded-xl border border-black/10 bg-white p-5 md:grid-cols-2">
      {e && <input type="hidden" name="editionId" value={v("id")} />}
      <label className="md:col-span-2"><span className="text-sm font-bold">Nome da corrida</span><input name="eventName" required defaultValue={v("event_name")} disabled={disabled} className={inp} /></label>
      <label><span className="text-sm font-bold">Ano</span><input name="year" type="number" required defaultValue={v("year") || String(new Date().getFullYear() + 1)} disabled={disabled} className={inp} /></label>
      <label><span className="text-sm font-bold">Data (se já confirmada)</span><input name="eventDate" type="date" defaultValue={v("event_date_s")} disabled={disabled} className={inp} /></label>
      <label><span className="text-sm font-bold">Cidade</span><input name="city" defaultValue={v("city") || v("event_city")} disabled={disabled} className={inp} /></label>
      <label><span className="text-sm font-bold">Estado</span><select name="uf" defaultValue={(v("state") || v("event_state")).trim()} disabled={disabled} className={inp}><option value="">—</option>{UFS.map((u) => <option key={u}>{u}</option>)}</select></label>
      <label><span className="text-sm font-bold">Situação</span><select name="status" defaultValue={v("status") || "SCHEDULED"} disabled={disabled} className={inp}>{Object.entries(EDITION_STATUS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label>
      <label><span className="text-sm font-bold">Quem marca o tempo (cronometragem)</span><input name="timingCompany" defaultValue={v("timing_company")} disabled={disabled} className={inp} /></label>
      <label><span className="text-sm font-bold">Site da corrida</span><input name="website" type="url" placeholder="https://" defaultValue={v("website")} disabled={disabled} className={inp} /></label>
      <label><span className="text-sm font-bold">Link de inscrição</span><input name="registrationUrl" type="url" placeholder="https://" defaultValue={v("registration_url")} disabled={disabled} className={inp} /></label>
      <label className="md:col-span-2"><span className="text-sm font-bold">Link dos resultados</span><input name="resultsUrl" type="url" placeholder="https://" defaultValue={v("results_url")} disabled={disabled} className={inp} /></label>
      <button disabled={disabled} className="h-12 rounded-lg bg-black px-6 font-bold text-white disabled:opacity-40 md:col-span-2 md:justify-self-start">{e ? "salvar" : "criar corrida"}</button>
    </form>
  );
}
