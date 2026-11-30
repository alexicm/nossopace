import "server-only";
import { db } from "./db";
import { hmac } from "./crypto";

/** Limite por janela fixa, persistido no banco (funciona com vários processos). */
export async function rateLimit(scope: string, identifier: string, max: number, windowSec: number): Promise<boolean> {
  const d = await db();
  const key = `${scope}:${hmac(identifier).slice(0, 32)}`; // nunca guarda IP/e-mail em claro
  const windowStart = new Date(Math.floor(Date.now() / (windowSec * 1000)) * windowSec * 1000).toISOString();
  const [row] = await d.query<{ hits: number }>(
    `insert into rate_limits (key, window_start, hits) values ($1, $2, 1)
     on conflict (key, window_start) do update set hits = rate_limits.hits + 1 returning hits`, [key, windowStart]);
  return (row?.hits ?? 0) <= max;
}
