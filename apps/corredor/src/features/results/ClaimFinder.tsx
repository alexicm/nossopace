"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { formatRaceTime } from "@trb/shared";
import { searchCandidatesAction, submitClaimAction } from "./actions";
import type { Candidate } from "./service";

/**
 * "Encontre seus resultados": candidatos por nome (só sugestão) → "é meu" → evidência (número de peito + comprovante opcional)
 * → análise humana. Nomes parecidos podem ser outras pessoas: o atleta confirma, o sistema não decide.
 */
export function ClaimFinder({ defaultName, documents }: { defaultName: string; documents: Array<{ id: string; name: string }> }) {
  const router = useRouter();
  const [q, setQ] = useState("");
  const [list, setList] = useState<Candidate[] | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const [form, setForm] = useState({ bib: "", note: "", documentId: "" });
  const [msg, setMsg] = useState<Record<string, string>>({});
  const [pending, start] = useTransition();

  const search = () => start(async () => {
    setErr(null);
    const r = await searchCandidatesAction(q);
    if (!r.ok) return setErr(r.error);
    setList(r.data);
  });
  const claim = (id: string) => start(async () => {
    const r = await submitClaimAction({ resultId: id, bib: form.bib, note: form.note, documentId: form.documentId || null });
    if (!r.ok) return setMsg({ ...msg, [id]: r.error });
    setMsg({ ...msg, [id]: r.bibMatch ? "Pedido enviado. O número de peito confere: agora é a revisão da equipe." : "Pedido enviado para revisão. O número de peito não conferiu com a fonte: anexe um comprovante para ajudar." });
    setOpen(null);
    setForm({ bib: "", note: "", documentId: "" });
    router.refresh();
    setList((l) => l?.map((c) => (c.id === id ? { ...c, claim: "mine-pending" } : c)) ?? null);
  });

  return (
    <div>
      <form onSubmit={(e) => { e.preventDefault(); search(); }} className="flex flex-wrap items-end gap-3">
        <label className="min-w-0 flex-1">
          <span className="t-label block text-black/70">nome como aparece nos resultados</span>
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={defaultName} className="mt-1 h-12 w-full border-b-2 border-black bg-transparent text-lg font-bold outline-none focus:border-pink" />
        </label>
        <button disabled={pending} className="h-12 bg-black px-5 text-sm font-bold text-white disabled:opacity-50">{pending ? "buscando…" : "Encontrar meus resultados"}</button>
      </form>
      <p className="mt-2 text-xs text-black/70">Deixe em branco para usar o nome da sua identidade. Tente também variações (abreviado, sem sobrenome do meio).</p>
      {err && <p role="alert" className="mt-3 text-sm text-pink">{err}</p>}

      {list && (
        <div className="mt-6" aria-live="polite">
          <p className="font-mono text-xs uppercase">{list.length} candidato(s) · nomes parecidos podem ser outras pessoas</p>
          {list.length === 0 ? (
            <p className="mt-4 border border-dashed border-black/30 p-6 font-serif text-black/70">Nada encontrado com esse nome na base atual. A base cresce a cada prova importada de fontes autorizadas.</p>
          ) : (
            <ul className="mt-3 divide-y divide-black/10 border-y border-black/10">
              {list.map((c) => (
                <li key={c.id} className="py-4">
                  <div className="grid gap-2 sm:grid-cols-[1fr_auto] sm:items-center">
                    <div>
                      <p className="font-bold">{c.name} <span className="font-normal text-black/70">· {c.place ?? "cidade não informada"}</span></p>
                      <p className="text-sm text-black/80">{c.event} {c.year} · {c.distance} · <span className="t-num font-bold">{formatRaceTime(c.timeMs)}</span>{c.category ? ` · ${c.category}` : ""}{c.team ? ` · ${c.team}` : ""}</p>
                    </div>
                    <div className="text-sm">
                      {c.claim === "mine-approved" ? <span className="bg-acid px-2 py-1 font-bold">validado ✓</span>
                        : c.claim === "mine-pending" ? <span className="bg-sun px-2 py-1 font-bold">em análise</span>
                        : c.claim === "taken" ? <span className="text-black/70">vinculado a outra identidade</span>
                        : <button type="button" onClick={() => setOpen(open === c.id ? null : c.id)} aria-expanded={open === c.id} className="min-h-11 border border-black px-4 font-bold">{c.claim === "mine-rejected" ? "pedir de novo" : "é meu"}</button>}
                    </div>
                  </div>
                  {open === c.id && (
                    <form onSubmit={(e) => { e.preventDefault(); claim(c.id); }} className="mt-4 grid gap-4 bg-paper p-4 sm:grid-cols-2">
                      <label className="block"><span className="t-label">número de peito que você usou</span>
                        <input required inputMode="numeric" value={form.bib} onChange={(e) => setForm({ ...form, bib: e.target.value })} className="t-num mt-1 h-12 w-full border-b-2 border-black bg-transparent text-xl font-bold outline-none" />
                      </label>
                      <label className="block"><span className="t-label">comprovante (opcional, do seu arquivo)</span>
                        <select value={form.documentId} onChange={(e) => setForm({ ...form, documentId: e.target.value })} className="mt-1 h-12 w-full border-b-2 border-black bg-transparent">
                          <option value="">nenhum</option>{documents.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
                        </select>
                      </label>
                      <label className="block sm:col-span-2"><span className="t-label">observação (opcional)</span>
                        <input value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} maxLength={500} className="mt-1 h-12 w-full border-b-2 border-black bg-transparent outline-none" />
                      </label>
                      <p className="text-xs text-black/70 sm:col-span-2">Seu pedido é revisado por uma pessoa da equipe. Reivindicar resultado de outra pessoa pode suspender sua identidade.</p>
                      <button disabled={pending} className="h-12 bg-black px-5 text-sm font-bold text-white sm:col-span-2 sm:justify-self-start">Enviar para validação</button>
                    </form>
                  )}
                  {msg[c.id] && <p role="status" className="mt-2 text-sm font-bold">{msg[c.id]}</p>}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
