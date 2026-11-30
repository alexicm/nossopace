import "server-only";
import { ufInfo, type Territory } from "@/lib/territory";

/** Consulta ViaCEP (com timeout). Devolve só dados territoriais; logradouro e número são descartados. */
export async function lookupCep(cepRaw: string): Promise<{ ok: true; territory: Territory } | { ok: false; error: "INVALID" | "NOT_FOUND" | "UNAVAILABLE" }> {
  const cep = cepRaw.replace(/\D/g, "");
  if (!/^\d{8}$/.test(cep)) return { ok: false, error: "INVALID" };
  try {
    const res = await fetch(`https://viacep.com.br/ws/${cep}/json/`, { signal: AbortSignal.timeout(5000), next: { revalidate: 86400 } });
    if (!res.ok) return { ok: false, error: res.status === 400 ? "INVALID" : "UNAVAILABLE" };
    const data = (await res.json()) as { erro?: boolean | string; localidade?: string; uf?: string; ibge?: string };
    if (data.erro || !data.uf || !data.localidade) return { ok: false, error: "NOT_FOUND" };
    const uf = ufInfo(data.uf);
    if (!uf) return { ok: false, error: "NOT_FOUND" };
    return { ok: true, territory: { city: data.localidade, uf: uf.uf, ufName: uf.nome, region: uf.regiao, ibge: data.ibge ? Number(data.ibge) : null, cepPrefix: cep.slice(0, 5), source: "viacep" } };
  } catch {
    return { ok: false, error: "UNAVAILABLE" };
  }
}

/** Municípios de uma UF (API de Localidades do IBGE) para correção manual. */
export async function municipalities(uf: string): Promise<Array<{ id: number; nome: string }>> {
  if (!ufInfo(uf)) return [];
  const res = await fetch(`https://servicodados.ibge.gov.br/api/v1/localidades/estados/${uf.toUpperCase()}/municipios?orderBy=nome`, {
    signal: AbortSignal.timeout(8000),
    next: { revalidate: 604800 },
  });
  if (!res.ok) return [];
  return ((await res.json()) as Array<{ id: number; nome: string }>).map((m) => ({ id: m.id, nome: m.nome }));
}

/** Endereço completo (para ASSESSORIAS/empresas, nunca para corredores): rua e bairro pelo ViaCEP. */
export async function lookupAddress(cepRaw: string): Promise<{ ok: true; street: string; district: string; city: string; uf: string } | { ok: false; error: "INVALID" | "NOT_FOUND" | "UNAVAILABLE" }> {
  const cep = cepRaw.replace(/\D/g, "");
  if (!/^\d{8}$/.test(cep)) return { ok: false, error: "INVALID" };
  try {
    const res = await fetch(`https://viacep.com.br/ws/${cep}/json/`, { signal: AbortSignal.timeout(5000), next: { revalidate: 86400 } });
    if (!res.ok) return { ok: false, error: "UNAVAILABLE" };
    const d = (await res.json()) as { erro?: boolean | string; logradouro?: string; bairro?: string; localidade?: string; uf?: string };
    if (d.erro || !d.uf || !d.localidade) return { ok: false, error: "NOT_FOUND" };
    return { ok: true, street: d.logradouro ?? "", district: d.bairro ?? "", city: d.localidade, uf: d.uf };
  } catch {
    return { ok: false, error: "UNAVAILABLE" };
  }
}
