"use client";
import { useEffect } from "react";
import { usePathname } from "next/navigation";

/**
 * Camada de eventos: id anônimo (cookie primário, sem PII) + envio ao endpoint próprio.
 * GA4 entra aqui quando NEXT_PUBLIC_GA_ID existir e houver consentimento (não carregado por padrão).
 */
export function Analytics() {
  const path = usePathname();
  useEffect(() => {
    if (!document.cookie.includes("rz_anon=")) {
      document.cookie = `rz_anon=${crypto.randomUUID()}; path=/; max-age=31536000; samesite=lax`;
    }
    const map: Record<string, string> = { "/": "landing_viewed", "/ranking": "ranking_viewed", "/eventos": "events_viewed" };
    if (map[path]) send(map[path]);
    const onClick = (e: MouseEvent) => {
      const a = (e.target as HTMLElement).closest("[data-cta]");
      if (a?.getAttribute("data-cta") === "hero-primary") send("hero_cta_clicked");
    };
    document.addEventListener("click", onClick);
    return () => document.removeEventListener("click", onClick);
  }, [path]);
  return null;
}

export function send(name: string, props: Record<string, string | number | boolean> = {}) {
  void fetch("/api/analytics", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ name, props }), keepalive: true }).catch(() => {});
}
