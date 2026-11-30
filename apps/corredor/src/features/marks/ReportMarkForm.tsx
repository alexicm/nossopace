"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2 } from "lucide-react";
import { reportMarkAction } from "./actions";
import { Input, Section, Select, TextArea, Toggle } from "@/features/forms/ui";

const DISTS = [["5K", "5 km"], ["10K", "10 km"], ["HALF_MARATHON", "21 km"], ["MARATHON", "42 km"], ["OUTRA", "outra"]] as const;
const UFS = ["AC","AL","AM","AP","BA","CE","DF","ES","GO","MA","MG","MS","MT","PA","PB","PE","PI","PR","RJ","RN","RO","RR","RS","SC","SE","SP","TO"];

/** "Não achei minha prova": cadastra a prova e o tempo. Fica em conferência até a equipe confirmar. */
export function ReportMarkForm({ docs }: { docs: { id: string; name: string }[] }) {
  const router = useRouter();
  const [v, setV] = useState({ eventName: "", eventDate: "", city: "", uf: "", distance: "10K", distanceKm: "", competitiveSex: "", h: "", m: "", s: "", bib: "", proofDocumentId: "", note: "" });
  const [err, setErr] = useState<{ field?: string; msg: string } | null>(null);
  const [done, setDone] = useState(false);
  const [pending, start] = useTransition();
  const set = (k: keyof typeof v) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setV({ ...v, [k]: e.target.value });
  const fe = (f: string) => (err?.field === f ? err.msg : undefined);
  const num = (x: string) => (x === "" ? 0 : Number(x));

  if (done) return (
    <div role="status" className="border-2 border-black bg-acid/30 p-6">
      <CheckCircle2 size={32} aria-hidden />
      <p className="mt-2 text-2xl font-black italic">marca enviada!</p>
      <p className="mt-1">Ela aparece abaixo como “em conferência”. Quando a equipe confirmar, entra no seu perfil e no ranking.</p>
      <button type="button" onClick={() => { setDone(false); setV({ ...v, eventName: "", eventDate: "", h: "", m: "", s: "", bib: "", note: "" }); }} className="mt-4 font-bold underline">cadastrar outra marca</button>
    </div>
  );

  return (
    <form noValidate className="space-y-5" onSubmit={(e) => { e.preventDefault(); start(async () => {
      const r = await reportMarkAction({ ...v, distanceKm: v.distance === "OUTRA" ? v.distanceKm || null : null, h: num(v.h), m: num(v.m), s: num(v.s), proofDocumentId: v.proofDocumentId || null });
      if (!r.ok) { setErr({ field: r.field, msg: r.error }); return; }
      setErr(null); setDone(true); router.refresh();
    }); }}>
      <Section n={1} title="a prova">
        <div className="md:col-span-2"><Input label="Nome da prova" name="eventName" value={v.eventName} onChange={set("eventName")} error={fe("eventName")} placeholder="como estava no número de peito ou no site" /></div>
        <Input label="Data da prova" name="eventDate" type="date" value={v.eventDate} onChange={set("eventDate")} error={fe("eventDate")} />
        <div className="grid grid-cols-[1fr_6rem] gap-3">
          <Input label="Cidade" name="city" value={v.city} onChange={set("city")} />
          <Select label="Estado" name="uf" value={v.uf} onChange={set("uf")} error={fe("uf")}><option value="">—</option>{UFS.map((u) => <option key={u}>{u}</option>)}</Select>
        </div>
      </Section>
      <Section n={2} title="sua marca" lead="O tempo que apareceu no resultado oficial (ou no seu certificado).">
        <div className="md:col-span-2"><p className="text-sm font-bold">Distância</p><div className="mt-1.5 flex flex-wrap gap-2">{DISTS.map(([k, l]) => <Toggle key={k} on={v.distance === k} onClick={() => setV({ ...v, distance: k })}>{l}</Toggle>)}</div></div>
        {v.distance === "OUTRA" && <Input label="Quantos km?" name="distanceKm" inputMode="decimal" value={v.distanceKm} onChange={set("distanceKm")} error={fe("distanceKm")} />}
        <div className="md:col-span-2"><p className="text-sm font-bold">Tempo</p>
          <div className="mt-1.5 flex items-end gap-2">
            <label className="w-20"><span className="text-xs">horas</span><input name="h" inputMode="numeric" maxLength={2} placeholder="0" value={v.h} onChange={set("h")} aria-invalid={err?.field === "h"} className="mt-1 h-12 w-full border-2 border-black/25 bg-white px-3 text-lg font-bold" /></label>
            <span className="pb-3 text-xl font-black">:</span>
            <label className="w-20"><span className="text-xs">min</span><input name="m" inputMode="numeric" maxLength={2} placeholder="00" value={v.m} onChange={set("m")} className="mt-1 h-12 w-full border-2 border-black/25 bg-white px-3 text-lg font-bold" /></label>
            <span className="pb-3 text-xl font-black">:</span>
            <label className="w-20"><span className="text-xs">seg</span><input name="s" inputMode="numeric" maxLength={2} placeholder="00" value={v.s} onChange={set("s")} className="mt-1 h-12 w-full border-2 border-black/25 bg-white px-3 text-lg font-bold" /></label>
          </div>
          {fe("h") && <p role="alert" className="mt-1 text-sm font-bold text-pink">{fe("h")}</p>}
        </div>
        <div><p className="text-sm font-bold">Categoria</p><div className="mt-1.5 flex gap-2"><Toggle on={v.competitiveSex === "F"} onClick={() => setV({ ...v, competitiveSex: "F" })}>feminino</Toggle><Toggle on={v.competitiveSex === "M"} onClick={() => setV({ ...v, competitiveSex: "M" })}>masculino</Toggle></div>{fe("competitiveSex") && <p role="alert" className="mt-1 text-sm font-bold text-pink">{fe("competitiveSex")}</p>}</div>
        <Input label="Número de peito (se lembrar)" name="bib" value={v.bib} onChange={set("bib")} />
      </Section>
      <Section n={3} title="comprovante" lead="Ajuda a conferir mais rápido: foto do resultado, do certificado ou do número de peito.">
        <div className="md:col-span-2">
          {docs.length ? (
            <Select label="Escolha um dos seus documentos" name="proofDocumentId" value={v.proofDocumentId} onChange={set("proofDocumentId")}><option value="">sem comprovante</option>{docs.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}</Select>
          ) : <p className="text-sm">Você ainda não tem documentos guardados. <a href="/minha-conta/arquivos" className="font-bold underline">Envie uma foto em Meus documentos</a> e volte aqui (ou envie sem comprovante).</p>}
          <p className="mt-2 text-xs text-black/70">Só a equipe que confere marcas vê o comprovante que você escolher aqui.</p>
        </div>
        <div className="md:col-span-2"><TextArea label="Recado para a equipe (se quiser)" name="note" value={v.note} onChange={set("note")} maxLength={500} /></div>
      </Section>
      {err && !["eventName", "eventDate", "uf", "distanceKm", "h", "competitiveSex"].includes(err.field ?? "") && <p role="alert" className="font-bold text-pink">{err.msg}</p>}
      <button disabled={pending} className="h-14 bg-black px-8 font-black text-white disabled:opacity-50">{pending ? "enviando…" : "Enviar minha marca"}</button>
    </form>
  );
}
