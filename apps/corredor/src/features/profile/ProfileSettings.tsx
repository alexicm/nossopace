"use client";
import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { PhotoCropper } from "@/features/onboarding/PhotoCropper";
import { requestDeletionAction, rotateTokenAction, savePrivacyAction } from "./actions";

type Prefs = { public_profile: boolean; show_photo: boolean; show_city: boolean; indexable: boolean; marketing_opt_in: boolean };

export function ProfileSettings({ athleteId, hasPhoto, slug, prefs, sport, email }: { athleteId: string; hasPhoto: boolean; slug: string; prefs: Prefs; sport: { distances: string[]; experience_level: string | null; club_name: string | null } | null; email: string }) {
  const router = useRouter();
  const [p, setP] = useState(prefs);
  const [msg, setMsg] = useState<string | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [v, setV] = useState(0);
  const toggle = (k: keyof Prefs) => setP({ ...p, [k]: !p[k] });
  const Row = ({ k, label, hint, disabled }: { k: keyof Prefs; label: string; hint: string; disabled?: boolean }) => (
    <label className={`flex items-start justify-between gap-6 border-b border-black/10 py-4 ${disabled ? "opacity-40" : ""}`}>
      <span><span className="block font-bold">{label}</span><span className="text-sm text-mute">{hint}</span></span>
      <input type="checkbox" role="switch" checked={p[k]} disabled={disabled} onChange={() => toggle(k)} className="mt-1 size-6 accent-black" />
    </label>
  );
  return (
    <div className="grid gap-12 lg:grid-cols-2">
      <section aria-labelledby="photo-h">
        <h2 id="photo-h" className="text-xl font-black italic">fotografia</h2>
        {file ? (
          <div className="mt-4 bg-black p-4"><PhotoCropper file={file} onCancel={() => setFile(null)} onConfirm={async (b) => {
            const fd = new FormData(); fd.append("photo", b, "foto.jpg");
            const r = await fetch("/api/photo", { method: "POST", body: fd });
            setFile(null); setV((x) => x + 1); setMsg(r.ok ? "Foto atualizada." : "Falha ao enviar a foto."); router.refresh();
          }} /></div>
        ) : (
          <div className="mt-4 flex items-end gap-4">
            {hasPhoto ? <img src={`/api/photo/${athleteId}?v=${v}`} alt="Sua foto atual" className="size-32 object-cover grayscale contrast-125" /> : <div className="grid size-32 place-items-center bg-black/5 text-sm text-mute">sem foto</div>}
            <label className="flex min-h-12 cursor-pointer items-center border border-black px-4 text-sm font-bold">{hasPhoto ? "trocar" : "adicionar"} foto
              <input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={(e) => e.target.files?.[0] && setFile(e.target.files[0])} />
            </label>
          </div>
        )}
        <h2 className="mt-12 text-xl font-black italic">perfil esportivo</h2>
        <dl className="mt-4 space-y-2 text-sm">
          <div><dt className="inline text-mute">distâncias: </dt><dd className="inline">{sport?.distances.join(", ") || "—"}</dd></div>
          <div><dt className="inline text-mute">nível: </dt><dd className="inline">{sport?.experience_level?.toLowerCase() ?? "—"}</dd></div>
          <div><dt className="inline text-mute">assessoria/clube: </dt><dd className="inline">{sport?.club_name ?? "—"}</dd></div>
          <div><dt className="inline text-mute">e-mail da conta: </dt><dd className="inline">{email}</dd></div>
        </dl>
      </section>
      <section aria-labelledby="privacy-h">
        <h2 id="privacy-h" className="text-xl font-black italic">privacidade</h2>
        <p className="mt-2 text-sm text-mute">CPF, data de nascimento e e-mail nunca são públicos.</p>
        <div className="mt-4">
          <Row k="public_profile" label="Perfil aberto para todos" hint="Uma página sua com nome, número e só o que você deixar abaixo." />
          <Row k="show_photo" label="Mostrar minha foto" hint="No seu perfil e quando alguém conferir a carteirinha." disabled={!p.public_profile} />
          <Row k="show_city" label="Mostrar cidade e estado" hint="Na carteirinha, no perfil e na verificação." />
          <Row k="indexable" label="Aparecer no Google" hint="Só vale com o perfil aberto." disabled={!p.public_profile} />
          <Row k="marketing_opt_in" label="Receber novidades por e-mail" hint="Avisos importantes da sua conta continuam chegando." />
        </div>
        <button onClick={async () => { const r = await savePrivacyAction(p); setMsg(r.ok ? "Preferências salvas." : r.error); router.refresh(); }} className="mt-6 h-12 bg-black px-5 text-sm font-bold text-white">Salvar preferências</button>
        {p.public_profile && <Link href={`/atleta/${slug}`} className="ml-4 text-sm underline">ver perfil público</Link>}
        <div className="mt-12 space-y-3 border-t border-black/10 pt-6 text-sm">
          <button onClick={async () => { await rotateTokenAction(); setMsg("Novo QR gerado. O anterior não funciona mais."); router.refresh(); }} className="block underline">Gerar um QR novo (o antigo para de funcionar)</button>
          <button onClick={async () => { if (confirm("Pedir a exclusão da sua conta e dos seus dados? A equipe confirma por e-mail.")) { await requestDeletionAction(); setMsg("Pedido de exclusão registrado."); } }} className="block text-pink underline">Pedir exclusão da conta</button>
        </div>
        <p aria-live="polite" className="mt-4 text-sm font-bold">{msg}</p>
      </section>
    </div>
  );
}
