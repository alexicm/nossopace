import { describe, expect, it } from "vitest";
import { isValidCnpj, maskCnpj, normalizeCnpj } from "./cnpj";

describe("CNPJ", () => {
  it("aceita CNPJ com dígitos certos (com ou sem máscara)", () => {
    expect(isValidCnpj("11.222.333/0001-81")).toBe(true);
    expect(isValidCnpj("11222333000181")).toBe(true);
  });
  it("recusa dígito errado, tamanho errado e números repetidos", () => {
    expect(isValidCnpj("11.222.333/0001-82")).toBe(false);
    expect(isValidCnpj("1122233300018")).toBe(false);
    expect(isValidCnpj("00000000000000")).toBe(false);
  });
  it("máscara e normalização", () => {
    expect(maskCnpj("11222333000181")).toBe("11.222.333/0001-81");
    expect(normalizeCnpj("11.222.333/0001-81")).toBe("11222333000181");
  });
});
