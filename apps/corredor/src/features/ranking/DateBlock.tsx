export function DateBlock({ date }: { date: string | null }) {
  const d = date ? new Date(date + "T12:00") : null;
  return (
    <div className="w-20 shrink-0 border-2 border-black text-center">
      <p className="t-num py-1 text-3xl font-black italic">{d ? String(d.getDate()).padStart(2, "0") : "—"}</p>
      <p className="bg-sun py-0.5 font-mono text-xs font-bold uppercase">{d ? d.toLocaleDateString("pt-BR", { month: "short" }).replace(".", "") : ""}</p>
      <p className="t-num py-1 font-mono text-xs">{d?.getFullYear() ?? ""}</p>
    </div>
  );
}
