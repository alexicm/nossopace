import { lookup } from "node:dns/promises";
import { isIP } from "node:net";

/**
 * Proteção contra SSRF: só http/https, sem credenciais na URL, portas padrão,
 * e o host precisa resolver EXCLUSIVAMENTE para IPs públicos.
 * A validação é refeita a cada redirecionamento (ver http.ts).
 *
 * Limitação conhecida: entre a resolução e a conexão existe janela de DNS rebinding.
 * Em produção, os workers rodam em rede sem acesso a serviços internos (ver SECURITY.md).
 */
export class UnsafeUrlError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "UnsafeUrlError";
  }
}

export type Resolver = (host: string) => Promise<string[]>;
const defaultResolver: Resolver = async (host) => (await lookup(host, { all: true })).map((a) => a.address);

export async function assertSafeUrl(raw: string, resolve: Resolver = defaultResolver): Promise<URL> {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new UnsafeUrlError("URL inválida");
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") throw new UnsafeUrlError(`protocolo não permitido: ${url.protocol}`);
  if (url.username || url.password) throw new UnsafeUrlError("credenciais na URL não são permitidas");
  if (url.port && url.port !== "80" && url.port !== "443") throw new UnsafeUrlError(`porta não permitida: ${url.port}`);
  const host = url.hostname.replace(/^\[|\]$/g, "");
  if (!host || host === "localhost" || host.endsWith(".localhost") || host.endsWith(".local") || host.endsWith(".internal")) {
    throw new UnsafeUrlError(`host não permitido: ${host}`);
  }
  let addrs: string[];
  if (isIP(host)) addrs = [host];
  else {
    try {
      addrs = await resolve(host);
    } catch {
      throw new UnsafeUrlError(`não foi possível resolver ${host}`);
    }
  }
  if (addrs.length === 0) throw new UnsafeUrlError(`sem endereço para ${host}`);
  for (const a of addrs) if (isPrivateAddress(a)) throw new UnsafeUrlError(`destino privado bloqueado: ${host} -> ${a}`);
  return url;
}

export function isPrivateAddress(ip: string): boolean {
  if (isIP(ip) === 4) {
    const [a, b] = ip.split(".").map(Number) as [number, number];
    return (
      a === 0 || a === 10 || a === 127 || a >= 224 ||
      (a === 100 && b >= 64 && b <= 127) || // CGNAT
      (a === 169 && b === 254) || // link-local / metadata de nuvem
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) ||
      (a === 192 && b === 0) ||
      (a === 198 && (b === 18 || b === 19))
    );
  }
  const v6 = ip.toLowerCase();
  if (v6 === "::" || v6 === "::1") return true;
  if (v6.startsWith("::ffff:")) return isPrivateAddress(v6.slice(7));
  return /^(fc|fd|fe8|fe9|fea|feb|ff)/.test(v6);
}
