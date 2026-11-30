"use client";
import { useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Flip, gsap, useGSAP } from "@/lib/motion/gsap";

export interface Folder { slug: string; name: string }
export interface Doc { id: string; name: string; mime: string; byte_size: number; created_at: string; issued_at: string | null; valid_until: string | null; folder: string }

export function ArchiveManager({ folders, docs }: { folders: Folder[]; docs: Doc[] }) {
  const router = useRouter();
  const root = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState<string | null>(null);
  const [q, setQ] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [preview, setPreview] = useState<Doc | null>(null);
  const { contextSafe } = useGSAP({ scope: root });

  const pick = contextSafe((slug: string | null) => {
    const state = Flip.getState(root.current!.querySelectorAll("[data-fold]"));
    setOpen(slug);
    requestAnimationFrame(() => {
      Flip.from(state, { duration: 0.6, ease: "race", absolute: true, nested: true });
      gsap.from(root.current!.querySelectorAll("[data-doc-row]"), { autoAlpha: 0, y: 12, stagger: 0.03, duration: 0.3 });
    });
  });

  const shown = useMemo(() => docs.filter((d) => (open ? d.folder === open : true) && (!q || d.name.toLowerCase().includes(q.toLowerCase()))), [docs, open, q]);

  async function upload(files: FileList | null) {
    if (!files?.length) return;
    setBusy(true); setMsg(null);
    for (const f of Array.from(files)) {
      const fd = new FormData(); fd.append("file", f); fd.append("folder", open ?? "outros");
      const r = await fetch("/api/documents", { method: "POST", body: fd });
      if (!r.ok) setMsg(r.status === 415 ? `${f.name}: formato não aceito.` : r.status === 413 ? `${f.name}: maior que 10 MB.` : `${f.name}: falha no envio.`);
    }
    setBusy(false); router.refresh();
  }
  async function patch(id: string, body: Record<string, unknown>) { await fetch(`/api/documents/${id}`, { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify(body) }); router.refresh(); }
  async function remove(id: string) { if (!confirm("Excluir este arquivo?")) return; await fetch(`/api/documents/${id}`, { method: "DELETE" }); router.refresh(); }

  return (
    <div ref={root} className="space-y-8">
      <div className={open ? "flex flex-wrap gap-2" : "grid grid-cols-2 gap-3 md:grid-cols-3"}>
        {folders.map((f, i) => {
          const n = docs.filter((d) => d.folder === f.slug).length;
          const on = open === f.slug;
          return (
            <button key={f.slug} data-fold data-flip-id={f.slug} onClick={() => pick(on ? null : f.slug)} aria-pressed={on}
              className={`relative text-left ${open ? `min-h-12 px-4 text-sm font-bold ${on ? "bg-black text-white" : "border border-black"}` : "flex aspect-[4/3] flex-col justify-end bg-black p-4 text-white"}`}>
              {!open && <span aria-hidden className="absolute -top-2.5 left-4 h-3 w-16" style={{ background: ["#B8F705", "#fff", "#EFE8DA", "#FF025A", "#fff", "#EFE8DA"][i % 6], outline: "1px solid #000" }} />}
              {!open && <span className="t-label t-num text-white/50">{String(n).padStart(2, "0")} arquivos</span>}
              <span className={open ? "" : "text-lg font-black italic lowercase"}>{f.name}</span>
            </button>
          );
        })}
      </div>
      <div className="flex flex-wrap items-end gap-3 border-t-2 border-black pt-6">
        <label className="flex-1">
          <span className="t-label block text-mute">buscar</span>
          <input value={q} onChange={(e) => setQ(e.target.value)} className="mt-1 h-12 w-full border-b-2 border-black bg-transparent outline-none focus:border-pink" placeholder="nome do arquivo" />
        </label>
        <label className={`flex h-12 cursor-pointer items-center bg-black px-5 text-sm font-bold text-white ${busy ? "opacity-50" : ""}`}>
          {busy ? "enviando…" : `enviar para ${folders.find((f) => f.slug === (open ?? "outros"))?.name.toLowerCase()}`}
          <input type="file" multiple accept="application/pdf,image/jpeg,image/png,image/webp" className="sr-only" disabled={busy} onChange={(e) => upload(e.target.files)} />
        </label>
      </div>
      <p aria-live="polite" className="text-sm text-pink">{msg}</p>
      {shown.length === 0 ? (
        <p className="border border-dashed border-black/30 p-8 text-center font-serif text-black/60">{docs.length ? "Nada encontrado com esse filtro." : "Seu arquivo está vazio. Comece por um certificado ou comprovante de inscrição."}</p>
      ) : (
        <ul className="divide-y divide-black/10 border-y border-black/10">
          {shown.map((d) => (
            <li key={d.id} data-doc-row className="grid gap-3 py-4 md:grid-cols-[1fr_auto] md:items-center">
              <div>
                <p className="font-bold">{d.name}</p>
                <p className="text-xs text-mute">{folders.find((f) => f.slug === d.folder)?.name} · {(d.byte_size / 1024).toFixed(0)} KB · enviado {new Date(d.created_at).toLocaleDateString("pt-BR")}{d.issued_at ? ` · emitido ${new Date(d.issued_at + "T12:00").toLocaleDateString("pt-BR")}` : ""}{d.valid_until ? ` · válido até ${new Date(d.valid_until + "T12:00").toLocaleDateString("pt-BR")}` : ""}</p>
              </div>
              <div className="flex flex-wrap gap-1 text-sm">
                <button onClick={() => setPreview(d)} className="min-h-10 px-2 underline">ver</button>
                <a href={`/api/documents/${d.id}`} className="min-h-10 px-2 py-2 underline">baixar</a>
                <button onClick={() => { const n = prompt("Novo nome", d.name); if (n) void patch(d.id, { name: n }); }} className="min-h-10 px-2 underline">renomear</button>
                <select aria-label="Mover para pasta" value={d.folder} onChange={(e) => patch(d.id, { folder: e.target.value })} className="min-h-10 border border-black/20 bg-white px-1">
                  {folders.map((f) => <option key={f.slug} value={f.slug}>{f.name}</option>)}
                </select>
                <button onClick={() => remove(d.id)} className="min-h-10 px-2 text-pink underline">excluir</button>
              </div>
            </li>
          ))}
        </ul>
      )}
      {preview && (
        <div role="dialog" aria-modal="true" aria-label={`Prévia de ${preview.name}`} className="fixed inset-0 z-50 flex flex-col bg-black/90 p-4" onKeyDown={(e) => e.key === "Escape" && setPreview(null)}>
          <div className="flex items-center justify-between text-white"><p className="font-bold">{preview.name}</p><button autoFocus onClick={() => setPreview(null)} className="min-h-12 px-3 font-bold">fechar ×</button></div>
          {preview.mime === "application/pdf"
            ? <iframe title={preview.name} src={`/api/documents/${preview.id}?preview=1`} className="mt-3 flex-1 bg-white" />
            : <img src={`/api/documents/${preview.id}?preview=1`} alt={preview.name} className="mx-auto mt-3 max-h-full flex-1 object-contain" />}
        </div>
      )}
    </div>
  );
}
