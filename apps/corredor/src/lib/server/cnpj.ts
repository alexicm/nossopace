import "server-only";
import { isValidCnpj, normalizeCnpj } from "@/lib/cnpj";

/**
 * Consulta pública de CNPJ (BrasilAPI → base aberta da Receita Federal).
 * Guardamos SÓ o útil para qualificar a assessoria/empresa: nada do quadro de sócios.
 * Fora de produção, CNPJs com a base de exemplo 11.222.333 respondem sem ir à internet (testes).
 */
export type CnpjStatus = "ATIVA" | "NAO_ATIVA" | "NAO_ENCONTRADO" | "A_CONFERIR";
export interface CnpjInfo {
  razao_social: string;
  nome_fantasia: string | null;
  situacao: string;
  municipio: string | null;
  uf: string | null;
  atividade: string | null;
  abertura: string | null;
}
export type CnpjResult = { ok: true; status: CnpjStatus; data: CnpjInfo | null } | { ok: false; error: "INVALID" };

const TEST_CNPJ = "11222333000181";

export async function lookupCnpj(raw: string): Promise<CnpjResult> {
  const cnpj = normalizeCnpj(raw);
  if (!isValidCnpj(cnpj)) return { ok: false, error: "INVALID" };
  if (cnpj.startsWith(TEST_CNPJ.slice(0, 8)) && process.env.NODE_ENV !== "production") {
    return { ok: true, status: "ATIVA", data: { razao_social: "ASSESSORIA DE TESTE LTDA", nome_fantasia: "Assessoria Teste", situacao: "ATIVA", municipio: "GOIANIA", uf: "GO", atividade: "Atividades de condicionamento físico", abertura: "2019-03-01" } };
  }
  try {
    const res = await fetch(`https://brasilapi.com.br/api/cnpj/v1/${cnpj}`, { signal: AbortSignal.timeout(6000), headers: { accept: "application/json" }, next: { revalidate: 86400 } });
    if (res.status === 404) return { ok: true, status: "NAO_ENCONTRADO", data: null };
    if (!res.ok) return { ok: true, status: "A_CONFERIR", data: null };
    const j = (await res.json()) as Record<string, unknown>;
    const situacao = String(j.descricao_situacao_cadastral ?? "").toUpperCase();
    const data: CnpjInfo = {
      razao_social: String(j.razao_social ?? ""),
      nome_fantasia: (j.nome_fantasia as string) || null,
      situacao,
      municipio: (j.municipio as string) || null,
      uf: (j.uf as string) || null,
      atividade: (j.cnae_fiscal_descricao as string) || null,
      abertura: (j.data_inicio_atividade as string) || null,
    };
    return { ok: true, status: situacao === "ATIVA" ? "ATIVA" : "NAO_ATIVA", data };
  } catch {
    // API fora do ar: salva "a conferir"; a equipe confere no painel.
    return { ok: true, status: "A_CONFERIR", data: null };
  }
}
