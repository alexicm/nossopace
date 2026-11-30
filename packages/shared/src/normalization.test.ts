import { describe, expect, it } from "vitest";
import {
  displayName,
  nameKey,
  nameTokens,
  normalizeCategory,
  parseDistanceLabel,
  parseFinishStatus,
  parseRaceTime,
  paceSecondsPerKm,
  STANDARD_DISTANCES_MM,
  teamKey,
} from "./index";

describe("tempos", () => {
  it("converte 02:59:43 em 10.783.000 ms (exemplo do prompt)", () => {
    expect(parseRaceTime("02:59:43")).toEqual({ ms: 10_783_000, precisionMs: 1000 });
  });
  it("preserva frações e a precisão original", () => {
    expect(parseRaceTime("2:59:43.25")).toEqual({ ms: 10_783_250, precisionMs: 10 });
    expect(parseRaceTime("2:59:43,2")).toEqual({ ms: 10_783_200, precisionMs: 100 });
  });
  it("mm:ss com duas partes", () => {
    expect(parseRaceTime("17:23")?.ms).toBe(1_043_000);
  });
  it("formato com letras", () => {
    expect(parseRaceTime("1h05m10s")?.ms).toBe(3_910_000);
  });
  it("tempos ausentes e status viram null (nunca inventa)", () => {
    for (const v of ["", "-", "--", "DNF", "DNS", null, undefined, "abc", "1:75:00"]) expect(parseRaceTime(v)).toBeNull();
  });
  it("pace em s/km", () => {
    expect(paceSecondsPerKm(10_783_000, STANDARD_DISTANCES_MM.MARATHON)).toBe(255);
  });
});

describe("distâncias", () => {
  it("meia maratona = 21.097,5 m em mm inteiros", () => {
    expect(parseDistanceLabel("Meia Maratona").declaredMm).toBe(21_097_500);
    expect(parseDistanceLabel("21K").standard).toBe("HALF_MARATHON");
    expect(parseDistanceLabel("42K").declaredMm).toBe(42_195_000);
    expect(parseDistanceLabel("10 km").declaredMm).toBe(10_000_000);
  });
  it("marca modalidades não pedestres (ACD, desafio)", () => {
    expect(parseDistanceLabel("ACD 42K").nonStandardModality).toBe(true);
    expect(parseDistanceLabel("DESAFIO").nonStandardModality).toBe(true);
    expect(parseDistanceLabel("42K").nonStandardModality).toBe(false);
  });
  it("distância desconhecida fica null", () => {
    expect(parseDistanceLabel("Kids").declaredMm).toBeNull();
  });
});

describe("nomes", () => {
  it("normaliza capitalização, espaços e partículas preservando acento na exibição", () => {
    expect(displayName("  JOÃO   DA  SILVA ")).toBe("João da Silva");
    expect(nameKey("João  da Silva")).toBe("joao da silva");
  });
  it("trata unicode decomposto e caracteres invisíveis", () => {
    expect(nameKey("José​ Lima")).toBe("jose lima");
  });
  it("tokens para comparação de abreviações", () => {
    expect(nameTokens("Alex R. dos Santos")).toEqual(["alex", "r", "santos"]);
  });
  it("chave de equipe não funde nomes diferentes", () => {
    expect(teamKey("Assessoria Esportiva SOMMA")).toBe("somma");
    expect(teamKey("SOMMA Running Club")).toBe("somma");
    expect(teamKey("BORA Assessoria")).not.toBe(teamKey("SOMMA"));
  });
});

describe("categorias", () => {
  it("faixa etária com sexo pela categoria", () => {
    expect(normalizeCategory("M3034")).toMatchObject({ sex: "M", division: "AGE_GROUP", sportClass: "OPEN", ageGroup: "30-34" });
    expect(normalizeCategory("F70+")).toMatchObject({ sex: "F", ageGroup: "70+", ageMax: null });
    expect(normalizeCategory("F7599")).toMatchObject({ ageGroup: "75+" });
    expect(normalizeCategory("F1617")).toMatchObject({ ageGroup: "16-17" });
  });
  it("cadeirantes e classes paralímpicas nunca viram OPEN", () => {
    expect(normalizeCategory("CAD-M").sportClass).toBe("WHEELCHAIR");
    expect(normalizeCategory("ACD 42K").sportClass).toBe("WHEELCHAIR");
    expect(normalizeCategory("DEV-F").sportClass).toBe("VISUAL_IMPAIRMENT");
    expect(normalizeCategory("HC-M").sportClass).toBe("HANDCYCLE");
  });
  it("elite e geral", () => {
    expect(normalizeCategory("ELT-F")).toMatchObject({ division: "ELITE", sex: "F", sportClass: "OPEN" });
    expect(normalizeCategory("GER-M")).toMatchObject({ division: "GENERAL", sex: "M" });
  });
  it("código desconhecido => UNKNOWN (bloqueia ranking)", () => {
    expect(normalizeCategory("XYZ").sportClass).toBe("UNKNOWN");
    expect(normalizeCategory("").sportClass).toBe("UNKNOWN");
  });
  it("conflito entre coluna de sexo e categoria vira UNKNOWN", () => {
    expect(normalizeCategory("F6064", "M").sex).toBe("UNKNOWN");
    expect(normalizeCategory("F6064", "F").sex).toBe("F");
  });
});

describe("status de chegada", () => {
  it("mapeia status", () => {
    expect(parseFinishStatus("DNF", false)).toBe("DNF");
    expect(parseFinishStatus("Desclassificado", true)).toBe("DSQ");
    expect(parseFinishStatus("", true)).toBe("FINISHED");
    expect(parseFinishStatus("", false)).toBe("UNKNOWN");
  });
});

describe("categorias Sport Timer (seções do PDF)", () => {
  it("F -25a29 42K", () => {
    expect(normalizeCategory("F -25a29 42K")).toMatchObject({ sex: "F", ageGroup: "25-29", sportClass: "OPEN" });
    expect(normalizeCategory("M -75a79 42K")).toMatchObject({ sex: "M", ageGroup: "75-79" });
  });
  it("GERAL com grafia errada da fonte", () => {
    expect(normalizeCategory("GERAL MFEMININA - 42K")).toMatchObject({ sex: "F", division: "GENERAL", sportClass: "OPEN" });
    expect(normalizeCategory("GERAL MASCULINA - 42K")).toMatchObject({ sex: "M", division: "GENERAL" });
  });
  it("PCD é paralímpico e PEM (desconhecido) bloqueia", () => {
    expect(normalizeCategory("M - 42K PCD")).toMatchObject({ sex: "M", sportClass: "OTHER_PARA" });
    expect(normalizeCategory("M - 42K PEM")).toMatchObject({ sex: "M", sportClass: "UNKNOWN" });
  });
});
