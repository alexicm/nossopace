/** Etiqueta editorial. status="soon" deixa explícito o que ainda não existe. */
export function Tag({ children, tone = "line" }: { children: React.ReactNode; tone?: "line" | "pink" | "acid" | "dark" }) {
  const t = { line: "border border-current", pink: "bg-pink text-black", acid: "bg-acid text-black", dark: "bg-black text-white" }[tone];
  return <span className={`t-label inline-flex items-center gap-1.5 px-2 py-1 ${t}`}>{children}</span>;
}

export function Soon({ label = "em breve" }: { label?: string }) {
  return <Tag tone="line">{label}</Tag>;
}
