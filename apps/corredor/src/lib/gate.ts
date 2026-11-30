/**
 * Senha de acesso ao site inteiro (fase fechada: só os donos da iniciativa).
 * A senha mora SÓ na variável SITE_PASSWORD (Vercel). O cookie guarda um carimbo derivado dela + AUTH_SECRET,
 * então trocar a senha derruba todos os acessos. Sem SITE_PASSWORD, o site fica aberto (ex.: local/testes).
 */
export const GATE_COOKIE = "np_gate";
export const gateEnabled = () => !!process.env.SITE_PASSWORD;

export async function gateToken(password: string): Promise<string> {
  const data = new TextEncoder().encode(`np-gate:v1:${password}:${process.env.AUTH_SECRET ?? "dev"}`);
  const hash = await crypto.subtle.digest("SHA-256", data);
  return [...new Uint8Array(hash)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

/** Comparação em tempo constante (strings hex do mesmo tamanho). */
export function sameToken(a: string, b: string) {
  if (a.length !== b.length) return false;
  let x = 0;
  for (let i = 0; i < a.length; i++) x |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return x === 0;
}
