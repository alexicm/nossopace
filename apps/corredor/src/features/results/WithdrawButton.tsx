"use client";
import { useTransition } from "react";
import { withdrawClaimAction } from "./actions";

export function WithdrawButton({ resultId }: { resultId: string }) {
  const [pending, start] = useTransition();
  return <button disabled={pending} onClick={() => start(() => withdrawClaimAction(resultId))} className="min-h-11 text-sm underline disabled:opacity-50">retirar pedido</button>;
}
