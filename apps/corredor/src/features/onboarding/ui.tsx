"use client";
import { forwardRef } from "react";

/** Campos do onboarding: label real, erro acessível (aria-describedby), alvo de toque >= 48px. */
export const Field = forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement> & { label: string; error?: string; hint?: string }>(
  function Field({ label, error, hint, id, className = "", ...rest }, ref) {
    const fid = id ?? rest.name!;
    return (
      <div className={className}>
        <label htmlFor={fid} className="t-label block text-white/60">{label}</label>
        <input ref={ref} id={fid} aria-invalid={!!error} aria-describedby={error ? `${fid}-err` : hint ? `${fid}-hint` : undefined}
          className="mt-2 h-14 w-full border-b-2 border-white/30 bg-transparent text-2xl font-bold text-white outline-none transition-colors placeholder:text-white/20 focus:border-acid aria-[invalid=true]:border-pink" {...rest} />
        {error ? <p id={`${fid}-err`} role="alert" className="mt-2 text-sm text-pink">{error}</p> : hint ? <p id={`${fid}-hint`} className="mt-2 text-xs text-white/50">{hint}</p> : null}
      </div>
    );
  },
);

export function Check({ label, checked, onChange, error, id }: { label: React.ReactNode; checked: boolean; onChange: (v: boolean) => void; error?: string; id: string }) {
  return (
    <div>
      <label htmlFor={id} className="flex min-h-12 cursor-pointer items-start gap-3 text-[15px] text-white/85">
        <input id={id} type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="peer sr-only" aria-invalid={!!error} />
        <span aria-hidden className="mt-0.5 grid size-6 shrink-0 place-items-center border-2 border-white/50 peer-checked:border-acid peer-checked:bg-acid peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-pink">
          <span className={`size-2.5 bg-black ${checked ? "" : "hidden"}`} />
        </span>
        <span>{label}</span>
      </label>
      {error && <p role="alert" className="ml-9 text-sm text-pink">{error}</p>}
    </div>
  );
}

export function Chip({ on, children, ...rest }: React.ButtonHTMLAttributes<HTMLButtonElement> & { on: boolean }) {
  return (
    <button type="button" aria-pressed={on} className={`min-h-12 border px-4 text-[15px] font-bold transition-colors ${on ? "border-acid bg-acid text-black" : "border-white/30 text-white hover:border-white"}`} {...rest}>
      {children}
    </button>
  );
}

export function Primary({ children, loading, ...rest }: React.ButtonHTMLAttributes<HTMLButtonElement> & { loading?: boolean }) {
  return (
    <button className="group inline-flex h-14 items-center gap-4 bg-white px-7 text-[15px] font-black text-black transition-colors hover:bg-acid disabled:opacity-40" disabled={loading || rest.disabled} {...rest}>
      {loading ? "aguarde…" : children}<span aria-hidden className="h-[2px] w-8 bg-black transition-transform duration-300 group-hover:translate-x-1" />
    </button>
  );
}
