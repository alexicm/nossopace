/**
 * Normalização de nomes de atletas e equipes.
 * O nome ORIGINAL é sempre preservado à parte; estas funções só produzem formas derivadas.
 */

const LOWER_PARTICLES = new Set(["da", "das", "de", "di", "do", "dos", "du", "e", "del", "la", "van", "von", "y"]);

const INVISIBLE_CHARS = new RegExp("[\\u0000-\\u001f\\u007f\\u200b-\\u200f\\u2028-\\u202f\\u2060\\ufeff]", "g");

/** Remove controles/zero-width, normaliza Unicode (NFC) e colapsa espaços. */
export function cleanText(input: string | null | undefined): string {
  if (!input) return "";
  return input
    .normalize("NFC")
    .replace(INVISIBLE_CHARS, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function stripAccents(input: string): string {
  return input.normalize("NFD").replace(/\p{M}+/gu, "").normalize("NFC");
}

/** Forma de exibição: "JOAO  DA SILVA" -> "Joao da Silva" (acentos mantidos). */
export function displayName(input: string | null | undefined): string {
  const cleaned = cleanText(input).replace(/\s*([.,])\s*/g, "$1 ").replace(/\s+/g, " ").trim();
  return cleaned
    .toLocaleLowerCase("pt-BR")
    .split(" ")
    .map((word, i) => {
      if (i > 0 && LOWER_PARTICLES.has(word)) return word;
      return word
        .split(/([-'’])/)
        .map((piece) => (piece.length > 0 && !/[-'’]/.test(piece) ? piece[0]!.toLocaleUpperCase("pt-BR") + piece.slice(1) : piece))
        .join("");
    })
    .join(" ");
}

/**
 * Chave de comparação: minúsculas, sem acento, sem pontuação, espaços simples.
 * Usada para busca e geração de CANDIDATOS de identidade — nunca para fundir atletas.
 */
export function nameKey(input: string | null | undefined): string {
  return stripAccents(cleanText(input))
    .toLowerCase()
    .replace(/[^a-z0-9 ]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** Tokens sem partículas, para comparação de nomes abreviados ("Alex R. Santos"). */
export function nameTokens(input: string | null | undefined): string[] {
  return nameKey(input)
    .split(" ")
    .filter((t) => t && !LOWER_PARTICLES.has(t));
}

/** Normaliza nome de equipe sem fundir equipes distintas: só limpeza e chave de comparação. */
export function teamKey(input: string | null | undefined): string {
  return nameKey(input)
    .replace(/\b(assessoria|esportiva|running|team|equipe|clube|club|corrida|de|da|do)\b/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function slugify(input: string): string {
  return nameKey(input).replace(/\s+/g, "-").replace(/-+/g, "-").slice(0, 80) || "sem-nome";
}
