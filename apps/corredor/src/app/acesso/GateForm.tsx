"use client";
import { useActionState } from "react";
import { unlockAction } from "./actions";

export function GateForm({ back }: { back: string }) {
  const [state, action, pending] = useActionState(unlockAction, undefined);
  return (
    <form action={action} className="mt-8 flex max-w-sm flex-col gap-3">
      <input type="hidden" name="volta" value={back} />
      <label htmlFor="senha" className="font-mono text-xs uppercase tracking-wider text-white/80">senha</label>
      <input id="senha" name="senha" type="password" inputMode="numeric" autoComplete="current-password" autoFocus required
        aria-invalid={!!state?.error} aria-describedby={state?.error ? "senha-err" : undefined}
        className="h-14 border-b-2 border-white/40 bg-transparent text-3xl font-bold tracking-[0.3em] text-white outline-none focus:border-acid" />
      {state?.error && <p id="senha-err" role="alert" className="text-sm font-bold text-pink">{state.error}</p>}
      <button disabled={pending} className="mt-2 h-14 bg-white font-black text-black hover:bg-acid disabled:opacity-50">{pending ? "conferindo…" : "Entrar"}</button>
    </form>
  );
}
