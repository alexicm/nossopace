import { BRAZIL_UFS } from "@/features/territory/brazil-map";

export interface Territory {
  city: string;
  uf: string;
  ufName: string;
  region: string;
  ibge: number | null;
  cepPrefix: string | null;
  source: "viacep" | "manual";
}

export const ufInfo = (uf: string) => BRAZIL_UFS.find((u) => u.uf === uf.toUpperCase());

/** Mensagem personalizada da seção territorial. */
export function territoryMessage(t: Pick<Territory, "city">, variant = 0): string {
  return variant % 2 === 0
    ? `${t.city} também faz parte desse movimento.`
    : `Seu corre começa em ${t.city}. Sua história pode chegar ao Brasil inteiro.`;
}
