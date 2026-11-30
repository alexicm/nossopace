import "server-only";
import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";

/** Segredo do servidor. Em dev, um valor fixo e explícito; em produção é obrigatório. */
function secret(name: "AUTH_SECRET" | "CPF_HMAC_SECRET"): string {
  const v = process.env[name];
  if (v && v.length >= 32) return v;
  if (process.env.NODE_ENV === "production") throw new Error(`${name} ausente ou curto (>= 32 caracteres)`);
  return `dev-only-${name}-nao-usar-em-producao-000000`;
}

export const hmac = (value: string, key: "AUTH_SECRET" | "CPF_HMAC_SECRET" = "AUTH_SECRET") =>
  createHmac("sha256", secret(key)).update(value).digest("hex");

export const randomToken = (bytes = 24) => randomBytes(bytes).toString("base64url");

export function safeEqual(a: string, b: string) {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

/** Código numérico de 6 dígitos sem viés de módulo. */
export function otpCode(): string {
  for (;;) {
    const n = randomBytes(4).readUInt32BE(0);
    if (n < 4_294_000_000) return String(n % 1_000_000).padStart(6, "0");
  }
}
