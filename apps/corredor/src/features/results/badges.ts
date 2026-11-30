/**
 * Passaporte de conquistas: regras PÚBLICAS e determinísticas.
 * Só contam resultados reivindicados e APROVADOS (validados), com status de concluinte.
 * Tempo usado: oficial; senão bruto; senão líquido; senão o publicado pela fonte (marcado).
 */
export interface ValidatedResult {
  resultId: string;
  distanceMm: number | null;
  timeMs: number | null;
  timeBasis: "official" | "gross" | "net" | "reported" | null;
  eventName: string;
  eventDate: string | null; // YYYY-MM-DD
  finished: boolean;
}

export interface Badge {
  id: string;
  group: "distancia" | "especial";
  label: string; // texto do carimbo
  sub: string; // linha de apoio
  rule: string; // regra pública
  tone: "cobalt" | "sun" | "pink" | "acid" | "flag" | "black";
  unlocked: boolean;
  unlockedAt: string | null;
  evidence: string | null; // prova / resultado que desbloqueou
}

const KM = 1_000_000;
const near = (mm: number | null, km: number, tol = 0.02) => mm !== null && Math.abs(mm / KM - km) <= km * tol;

type Rule = { id: string; group: Badge["group"]; label: string; sub: string; rule: string; tone: Badge["tone"]; test: (r: ValidatedResult) => boolean };

const RULES: Rule[] = [
  { id: "d5", group: "distancia", label: "5k", sub: "corrida", rule: "Concluir uma prova de 5 km.", tone: "acid", test: (r) => near(r.distanceMm, 5) },
  { id: "d10", group: "distancia", label: "10k", sub: "corrida", rule: "Concluir uma prova de 10 km.", tone: "cobalt", test: (r) => near(r.distanceMm, 10) },
  { id: "d15", group: "distancia", label: "15k", sub: "corrida", rule: "Concluir uma prova de 15 km.", tone: "flag", test: (r) => near(r.distanceMm, 15) },
  { id: "d21", group: "distancia", label: "21k", sub: "meia", rule: "Concluir uma meia maratona (21,0975 km).", tone: "sun", test: (r) => near(r.distanceMm, 21.0975, 0.01) },
  { id: "d30", group: "distancia", label: "30k", sub: "corrida", rule: "Concluir uma prova de 30 km.", tone: "pink", test: (r) => near(r.distanceMm, 30) },
  { id: "d42", group: "distancia", label: "42k", sub: "maratona", rule: "Concluir uma maratona (42,195 km).", tone: "black", test: (r) => near(r.distanceMm, 42.195, 0.01) },
  { id: "ultra", group: "distancia", label: "ultra", sub: "+42 km", rule: "Concluir uma prova acima de 42,2 km.", tone: "flag", test: (r) => (r.distanceMm ?? 0) > 42_300_000 },
  { id: "first", group: "especial", label: "1ª", sub: "prova validada", rule: "Ter o primeiro resultado validado na sua identidade.", tone: "acid", test: () => true },
  { id: "sub25-5", group: "especial", label: "sub 25", sub: "5 km", rule: "5 km abaixo de 25:00.", tone: "cobalt", test: (r) => near(r.distanceMm, 5) && (r.timeMs ?? Infinity) < 25 * 60_000 },
  { id: "sub50-10", group: "especial", label: "sub 50", sub: "10 km", rule: "10 km abaixo de 50:00.", tone: "pink", test: (r) => near(r.distanceMm, 10) && (r.timeMs ?? Infinity) < 50 * 60_000 },
  { id: "sub2-21", group: "especial", label: "sub 2h", sub: "meia", rule: "Meia maratona abaixo de 2:00:00.", tone: "sun", test: (r) => near(r.distanceMm, 21.0975, 0.01) && (r.timeMs ?? Infinity) < 2 * 3_600_000 },
  { id: "sub4-42", group: "especial", label: "sub 4h", sub: "maratona", rule: "Maratona abaixo de 4:00:00.", tone: "flag", test: (r) => near(r.distanceMm, 42.195, 0.01) && (r.timeMs ?? Infinity) < 4 * 3_600_000 },
  { id: "sub3-42", group: "especial", label: "sub 3h", sub: "maratona", rule: "Maratona abaixo de 3:00:00.", tone: "black", test: (r) => near(r.distanceMm, 42.195, 0.01) && (r.timeMs ?? Infinity) < 3 * 3_600_000 },
];

export function computeBadges(results: ValidatedResult[], opts: { founderNumber: number | null }): Badge[] {
  const done = results.filter((r) => r.finished).sort((a, b) => (a.eventDate ?? "").localeCompare(b.eventDate ?? ""));
  const badges: Badge[] = RULES.map((rule) => {
    const hit = done.find(rule.test);
    return {
      id: rule.id, group: rule.group, label: rule.label, sub: rule.sub, rule: rule.rule, tone: rule.tone,
      unlocked: !!hit, unlockedAt: hit?.eventDate ?? null, evidence: hit ? hit.eventName : null,
    };
  });
  badges.push({
    id: "founder", group: "especial", label: "fundador", sub: opts.founderNumber ? `nº ${opts.founderNumber.toLocaleString("pt-BR")}` : "10 mil primeiros",
    rule: "Estar entre as 10 mil primeiras identidades emitidas (simbólico).", tone: "pink",
    unlocked: opts.founderNumber !== null, unlockedAt: null, evidence: opts.founderNumber ? "identidade emitida" : null,
  });
  return badges;
}

export interface BestMark { key: "5K" | "10K" | "21K" | "42K"; label: string; timeMs: number | null; basis: ValidatedResult["timeBasis"]; eventName: string | null; eventDate: string | null; paceSecPerKm: number | null }

export function bestMarks(results: ValidatedResult[]): BestMark[] {
  const defs = [
    { key: "5K" as const, label: "5 km", km: 5, tol: 0.02 },
    { key: "10K" as const, label: "10 km", km: 10, tol: 0.02 },
    { key: "21K" as const, label: "Meia maratona", km: 21.0975, tol: 0.01 },
    { key: "42K" as const, label: "Maratona", km: 42.195, tol: 0.01 },
  ];
  return defs.map((d) => {
    const best = results.filter((r) => r.finished && r.timeMs && near(r.distanceMm, d.km, d.tol)).sort((a, b) => a.timeMs! - b.timeMs! || (a.eventDate ?? "").localeCompare(b.eventDate ?? ""))[0];
    return {
      key: d.key, label: d.label, timeMs: best?.timeMs ?? null, basis: best?.timeBasis ?? null, eventName: best?.eventName ?? null, eventDate: best?.eventDate ?? null,
      paceSecPerKm: best?.timeMs ? Math.round(best.timeMs / 1000 / d.km) : null,
    };
  });
}
