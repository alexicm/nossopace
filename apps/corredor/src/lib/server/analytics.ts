import "server-only";
import { cookies } from "next/headers";
import { db } from "./db";

/**
 * Eventos de produto SEM dados pessoais: nome do evento + id anônimo de navegador + props não identificáveis.
 * Propriedades com cara de PII são descartadas.
 */
const PII = /@|\d{3}\.?\d{3}\.?\d{3}-?\d{2}|\d{5}-?\d{3}/;

export async function track(name: string, props: Record<string, string | number | boolean | null>) {
  const safe = Object.fromEntries(Object.entries(props).filter(([, v]) => !(typeof v === "string" && PII.test(v))));
  const anon = (await cookies()).get("rz_anon")?.value ?? null;
  try {
    await (await db()).query(`insert into analytics_events (name, anon_id, props) values ($1,$2,$3)`, [name, anon, JSON.stringify(safe)]);
  } catch {
    /* analytics nunca quebra o fluxo */
  }
}
