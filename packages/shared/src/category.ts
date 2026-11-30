import type { CompetitiveSex, Division, SportClass } from "./enums";
import { nameKey } from "./names";

/**
 * Taxonomia de categorias. A categoria ORIGINAL é sempre preservada; aqui só derivamos
 * campos padronizados. Regras conservadoras:
 *  - Sexo vem da categoria/coluna da fonte, nunca do nome do atleta.
 *  - Código não reconhecido => sportClass UNKNOWN (bloqueia ranking OPEN até revisão).
 *  - Classe esportiva nunca é deduzida pelo tempo de prova (o tempo só gera ALERTA).
 */
export interface NormalizedCategory {
  original: string;
  normalized: string | null;
  sex: CompetitiveSex;
  division: Division;
  sportClass: SportClass;
  ageMin: number | null;
  ageMax: number | null;
  /** Rótulo padronizado de faixa etária, ex.: "30-34", "70+". */
  ageGroup: string | null;
  recognized: boolean;
}

/** Prefixos de classes paralímpicas / adaptadas conhecidos em fontes brasileiras. */
const PARA_CODES: Array<[RegExp, SportClass]> = [
  [/^(cad(eirante)?|acd|wheelchair|wc|cr)\b/, "WHEELCHAIR"],
  [/^(hc|handbike|hand ?cycle)\b/, "HANDCYCLE"],
  [/^(dev|dv|deficiente visual|visual|t1[123])\b/, "VISUAL_IMPAIRMENT"],
  [/^(dau|da|auditivo|deficiente auditivo)\b/, "HEARING_IMPAIRMENT"],
  [/^(di|intelectual|t20)\b/, "INTELLECTUAL_IMPAIRMENT"],
  [/^(dmi|dms|dfm|amputado|t4[2-7]|t6[1-4])\b/, "LIMB_IMPAIRMENT"],
  [/^(pcd|pne|para|les)\b/, "OTHER_PARA"],
];

export function normalizeCategory(original: string | null | undefined, sexColumn?: string | null): NormalizedCategory {
  const raw = (original ?? "").trim();
  // Remove o rótulo de distância embutido ("F -25a29 42K" -> "f 25a29").
  const key = nameKey(raw)
    .replace(/\b\d{1,3}\s?k(m)?\b/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  const result: NormalizedCategory = {
    original: raw,
    normalized: null,
    sex: parseSex(sexColumn),
    division: "UNKNOWN",
    sportClass: "UNKNOWN",
    ageMin: null,
    ageMax: null,
    ageGroup: null,
    recognized: false,
  };

  if (!key) {
    // Sem categoria: não sabemos a classe; continua UNKNOWN.
    return result;
  }

  // Sexo pelo sufixo/prefixo da CATEGORIA ("ELT-M", "F3034", "GER-F", "Masculino 30-34").
  const sexFromCategory = sexFromCategoryKey(key);
  if (sexFromCategory !== "UNKNOWN") {
    if (result.sex !== "UNKNOWN" && result.sex !== sexFromCategory) {
      // Conflito entre coluna de sexo e categoria: mantém UNKNOWN para revisão.
      result.sex = "UNKNOWN";
    } else result.sex = sexFromCategory;
  }

  const keyNoSex = key.replace(/^(f|m|x|feminin[ao]|masculin[ao])\s+/, "");
  for (const [re, cls] of PARA_CODES) {
    if (re.test(key) || re.test(keyNoSex)) {
      result.sportClass = cls;
      result.division = "GENERAL";
      result.recognized = true;
      result.normalized = `${cls}${result.sex !== "UNKNOWN" ? `-${result.sex}` : ""}`;
      return result;
    }
  }

  if (/^(elt|elite)\b/.test(keyNoSex)) {
    return { ...result, division: "ELITE", sportClass: "OPEN", recognized: true, normalized: `ELITE-${result.sex}` };
  }
  if (/^(ger|geral|general|overall|open)\b/.test(keyNoSex)) {
    return { ...result, division: "GENERAL", sportClass: "OPEN", recognized: true, normalized: `GERAL-${result.sex}` };
  }

  // Faixa etária: "F3034", "M 30-34", "Masculino 30 a 34", "F70+", "F7599", "M 18 a 29"
  const age =
    /^(?:[fmx]|feminin[ao]|masculin[ao]|fem|masc)?\s*(\d{2})\s*(?:a|-|ate)?\s*(\d{2})$/.exec(key) ??
    /^(?:[fmx])(\d{2})(\d{2})$/.exec(key.replace(/\s+/g, ""));
  const agePlus = /^(?:[fmx]|fem(?:inino)?|masc(?:ulino)?)?\s*(\d{2})\s*(?:\+|mais|acima)$/.exec(raw.toLowerCase().replace(/\s+/g, " ")) ??
    /^(?:[fmx])(\d{2})\+$/.exec(raw.toLowerCase().replace(/\s+/g, ""));

  if (age) {
    const min = Number(age[1]);
    let max = Number(age[2]);
    if (max === 99) max = 120; // "F7599" = 75 ou mais
    if (min <= max && min >= 5) {
      const ageGroup = max >= 120 ? `${min}+` : `${min}-${max}`;
      return {
        ...result,
        division: "AGE_GROUP",
        sportClass: "OPEN",
        ageMin: min,
        ageMax: max >= 120 ? null : max,
        ageGroup,
        recognized: true,
        normalized: `${result.sex}-${ageGroup}`,
      };
    }
  }
  if (agePlus) {
    const min = Number(agePlus[1]);
    return {
      ...result,
      division: "AGE_GROUP",
      sportClass: "OPEN",
      ageMin: min,
      ageMax: null,
      ageGroup: `${min}+`,
      recognized: true,
      normalized: `${result.sex}-${min}+`,
    };
  }

  return result;
}

export function parseSex(value: string | null | undefined): CompetitiveSex {
  const k = nameKey(value ?? "");
  if (!k) return "UNKNOWN";
  if (["f", "fem", "feminino", "female", "w", "women", "mulher"].includes(k)) return "F";
  if (["m", "masc", "masculino", "male", "men", "homem"].includes(k)) return "M";
  if (["x", "misto", "mixed", "n", "nao binario", "nb"].includes(k)) return "X";
  return "UNKNOWN";
}

function sexFromCategoryKey(key: string): CompetitiveSex {
  const compact = key.replace(/\s+/g, "");
  if (/feminin[ao]|(^|\s)fem(\s|$)/.test(key) || /^f\d{2}/.test(compact) || /^f\s/.test(key) || /\sf$/.test(key)) return "F";
  if (/masculin[ao]|(^|\s)masc(\s|$)/.test(key) || /^m\d{2}/.test(compact) || /^m\s/.test(key) || /\sm$/.test(key)) return "M";
  return "UNKNOWN";
}
