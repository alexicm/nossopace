import "server-only";
import { cache } from "react";
import { teamKey as toTeamKey } from "@trb/shared";
import { computeRanking, type RankableResult, type RankingRule } from "@trb/ranking-engine";
import { db } from "@/lib/server/db";

/**
 * Dados do ranking nacional (app do corredor). Mesma base Silver da Running Data Platform.
 * Prévia local: edições ainda não publicadas aparecem SÓ fora de produção, com aviso na página.
 * Escala: hoje carrega em memória (1.600 linhas); em produção vira consultas agregadas/materialized views.
 */
export const PREVIEW = process.env.NODE_ENV !== "production";

export const DISTANCES = [
  { slug: "5k", key: "5K", label: "5 km", short: "5K", tone: "acid", sub: [25, 30, 40].map((m) => m * 60_000) },
  { slug: "10k", key: "10K", label: "10 km", short: "10K", tone: "cobalt", sub: [50, 60, 70].map((m) => m * 60_000) },
  { slug: "21k", key: "HALF_MARATHON", label: "Meia maratona", short: "21K", tone: "sun", sub: [90, 120, 150].map((m) => m * 60_000) },
  { slug: "42k", key: "MARATHON", label: "Maratona", short: "42K", tone: "pink", sub: [180, 210, 240, 270].map((m) => m * 60_000) },
] as const;
export type DistanceDef = (typeof DISTANCES)[number];
export const distanceBySlug = (s: string | undefined) => DISTANCES.find((d) => d.slug === s) ?? DISTANCES[3];

export interface Row {
  id: string;
  name: string;
  sex: "F" | "M" | "X" | "UNKNOWN";
  sportClass: string;
  ageGroup: string | null;
  category: string | null;
  city: string | null;
  uf: string | null;
  team: string | null;
  teamKey: string | null;
  std: string | null;
  distanceLabel: string;
  timeMs: number | null;
  basis: "official" | "gross" | "net" | "reported" | null;
  times: RankableResult["times"];
  finished: boolean;
  eligible: boolean;
  reasons: string[];
  course: RankableResult["courseStatus"];
  editionId: string;
  event: string;
  eventSlug: string;
  year: number;
  date: string | null;
  eventCity: string | null;
  eventUf: string | null;
  overallRank: number | null;
  genderRank: number | null;
  timing: string | null;
}

export const loadRows = cache(async (): Promise<Row[]> => {
  const rows = await (await db()).query<Record<string, unknown>>(`
    select r.id, r.normalized_athlete_name, r.competitive_sex, r.sport_class, r.age_group, r.original_category, r.athlete_city, r.athlete_state,
           r.original_team_name, d.standard_distance, d.label, r.official_time_ms, r.gross_time_ms, r.net_time_ms, r.reported_time_ms,
           r.finish_status, r.ranking_eligible, r.ineligibility_reasons, r.course_verification_status, ed.id edition_id, ev.name event, ev.slug,
           ed.year, ed.event_date::text event_date, ed.city ed_city, ed.state ed_state, r.overall_rank, r.gender_rank, ed.timing_company
      from race_results r join race_distances d on d.id = r.distance_id join race_editions ed on ed.id = r.edition_id join race_events ev on ev.id = ed.event_id
     where ${PREVIEW ? "true" : "ed.published"} and r.natural_key not like 'demo-%'`); // provas simuladas (perfil de demonstração) nunca entram
  return rows.map((r) => {
    const times = { official: n(r.official_time_ms), gross: n(r.gross_time_ms), net: n(r.net_time_ms), reported: n(r.reported_time_ms) };
    const basis = times.official ? "official" : times.gross ? "gross" : times.net ? "net" : times.reported ? "reported" : null;
    const team = cleanTeam(r.original_team_name as string | null);
    return {
      id: String(r.id), name: String(r.normalized_athlete_name), sex: r.competitive_sex as Row["sex"], sportClass: String(r.sport_class),
      ageGroup: (r.age_group as string) ?? null, category: (r.original_category as string) ?? null, city: (r.athlete_city as string) ?? null, uf: (r.athlete_state as string) ?? null,
      team, teamKey: team ? toTeamKey(team) || null : null, std: (r.standard_distance as string) ?? null, distanceLabel: String(r.label),
      timeMs: basis ? (times[basis] as number) : null, basis, times, finished: r.finish_status === "FINISHED", eligible: !!r.ranking_eligible,
      reasons: (r.ineligibility_reasons as string[]) ?? [], course: r.course_verification_status as Row["course"], editionId: String(r.edition_id),
      event: String(r.event), eventSlug: String(r.slug), year: Number(r.year), date: (r.event_date as string) ?? null,
      eventCity: (r.ed_city as string) ?? null, eventUf: (r.ed_state as string) ?? null, overallRank: n(r.overall_rank), genderRank: n(r.gender_rank),
      timing: (r.timing_company as string) ?? null,
    };
  });
});

function n(v: unknown): number | null { return v == null ? null : Number(v); }
function cleanTeam(t: string | null): string | null {
  if (!t) return null;
  const s = t.trim();
  return /^(-+|—|avulso|sem equipe|individual|nenhuma?|\.)$/i.test(s) ? null : s;
}
const median = (xs: number[]) => { if (!xs.length) return null; const s = [...xs].sort((a, b) => a - b); const m = Math.floor(s.length / 2); return s.length % 2 ? s[m]! : Math.round((s[m - 1]! + s[m]!) / 2); };
const quantile = (sorted: number[], q: number) => (sorted.length ? sorted[Math.min(sorted.length - 1, Math.floor(q * sorted.length))]! : null);

/** Mesma população para ranking e estatísticas: concluintes OPEN elegíveis, com tempo. */
export const inPopulation = (r: Row) => r.finished && r.eligible && r.sportClass === "OPEN" && r.timeMs !== null && (r.sex === "F" || r.sex === "M");

export async function coverage() {
  const rows = await loadRows();
  const editions = new Map<string, Row>();
  rows.forEach((r) => editions.set(r.editionId, r));
  const sources = new Set([...editions.values()].map((r) => r.timing).filter(Boolean));
  return {
    results: rows.length,
    finished: rows.filter((r) => r.finished).length,
    eligible: rows.filter(inPopulation).length,
    events: editions.size,
    ufs: new Set([...editions.values()].map((r) => r.eventUf).filter(Boolean)).size,
    timing: [...sources] as string[],
    lastDate: [...editions.values()].map((r) => r.date).filter(Boolean).sort().at(-1) ?? null,
    excludedPara: rows.filter((r) => r.finished && r.sportClass !== "OPEN" && r.sportClass !== "UNKNOWN").length,
    excludedUnknown: rows.filter((r) => r.finished && r.sportClass === "UNKNOWN").length,
  };
}

export async function seasonPanel(year: number | null) {
  const rows = (await loadRows()).filter((r) => r.finished && (r.sex === "F" || r.sex === "M") && (!year || r.year === year));
  const by = new Map<string, number>();
  rows.forEach((r) => r.std && by.set(r.std, (by.get(r.std) ?? 0) + 1));
  const lead = [...by.entries()].sort((a, b) => b[1] - a[1])[0];
  const leadDef = DISTANCES.find((d) => d.key === lead?.[0]);
  return {
    participations: rows.length,
    events: new Set(rows.map((r) => r.editionId)).size,
    leader: leadDef ? { label: leadDef.short, pct: Math.round(((lead![1] / rows.length) * 1000)) / 10 } : null,
    years: [...new Set((await loadRows()).map((r) => r.year))].sort((a, b) => b - a),
  };
}

export async function distanceStats(def: DistanceDef, year: number | null) {
  const rows = (await loadRows()).filter((r) => r.std === def.key && (!year || r.year === year));
  const part = (s: "F" | "M") => rows.filter((r) => r.finished && r.sex === s).length;
  const times = (s: "F" | "M") => rows.filter((r) => inPopulation(r) && r.sex === s).map((r) => r.timeMs!).sort((a, b) => a - b);
  const sexStats = (s: "F" | "M") => {
    const t = times(s);
    return {
      participations: part(s),
      best: t[0] ?? null,
      avg: t.length ? Math.round(t.reduce((a, b) => a + b, 0) / t.length) : null,
      median: median(t),
      p10: quantile(t, 0.1),
      sub: def.sub.map((lim) => ({ lim, pct: t.length ? Math.round((t.filter((x) => x < lim).length / t.length) * 1000) / 10 : null })),
      n: t.length,
    };
  };
  return { F: sexStats("F"), M: sexStats("M"), events: new Set(rows.map((r) => r.editionId)).size, total: rows.filter((r) => r.finished).length };
}

export interface RankingFilters { def: DistanceDef; sex: "F" | "M"; age: string | null; uf: string | null; team: string | null; year: number | null; cls: "OPEN" | "PARA" }

export async function nationalRanking(f: RankingFilters) {
  const all = await loadRows();
  const scoped = all.filter((r) => r.std === f.def.key && (!f.year || r.year === f.year) && (!f.age || r.ageGroup === f.age) && (!f.uf || r.uf === f.uf) && (!f.team || r.teamKey === f.team));
  const paraClasses = ["WHEELCHAIR", "HANDCYCLE", "VISUAL_IMPAIRMENT", "HEARING_IMPAIRMENT", "INTELLECTUAL_IMPAIRMENT", "LIMB_IMPAIRMENT", "OTHER_PARA"];
  const rule: RankingRule = {
    id: `nacional-${f.cls.toLowerCase()}-${f.def.slug}-${f.sex.toLowerCase()}${f.age ? `-${f.age}` : ""}${f.uf ? `-${f.uf}` : ""}${f.team ? `-eq` : ""}${f.year ? `-${f.year}` : ""}`,
    version: 1, title: "Ranking nacional", distance: f.def.key as RankingRule["distance"], season: f.year ? { from: `${f.year}-01-01`, to: `${f.year}-12-31` } : null,
    sex: f.sex, sportClass: f.cls === "OPEN" ? "OPEN" : "OTHER_PARA", timeBasis: ["official", "gross", "net", "reported"], requireCertifiedCourse: false, bestPerCompetitor: true, limit: 1000, methodology: "",
  };
  // Paralímpico: classes não se misturam entre si; v1 agrupa a marcação genérica "PCD" (OTHER_PARA) da fonte.
  const input: RankableResult[] = scoped.filter((r) => (f.cls === "OPEN" ? true : paraClasses.includes(r.sportClass))).map((r) => ({
    id: r.id, athleteId: null, displayName: r.name, sex: r.sex, sportClass: f.cls === "PARA" && paraClasses.includes(r.sportClass) ? "OTHER_PARA" : (r.sportClass as RankableResult["sportClass"]),
    standardDistance: r.std as RankableResult["standardDistance"], eventDate: r.date, editionId: r.editionId, eventName: r.event, sourceId: r.timing ?? "",
    eligible: f.cls === "PARA" ? r.finished && r.timeMs !== null && r.sex !== "UNKNOWN" : r.eligible, reasons: r.reasons, courseStatus: r.course, times: r.times, teamName: r.team, ageGroup: r.ageGroup,
  }));
  const snap = computeRanking(rule, input);
  const byId = new Map(scoped.map((r) => [r.id, r]));
  const leader = snap.entries[0]?.timeMs ?? null;
  const exclusions = new Map<string, number>();
  snap.exclusions.forEach((x) => exclusions.set(x.reason, (exclusions.get(x.reason) ?? 0) + 1));
  return {
    snap,
    entries: snap.entries.map((e) => ({ ...e, row: byId.get(e.resultId)!, gap: leader !== null ? e.timeMs - leader : null })),
    exclusions: [...exclusions.entries()].sort((a, b) => b[1] - a[1]),
    options: {
      ages: [...new Set(all.filter((r) => r.std === f.def.key && r.sex === f.sex && r.ageGroup).map((r) => r.ageGroup!))].sort(ageSort),
      ufs: [...new Set(all.filter((r) => r.std === f.def.key && r.uf).map((r) => r.uf!))].sort(),
      teams: topTeams(all.filter((r) => r.std === f.def.key && r.teamKey), 40),
    },
  };
}

function ageSort(a: string, b: string) { return parseInt(a) - parseInt(b); }
function topTeams(rows: Row[], n: number) {
  const m = new Map<string, { key: string; name: string; count: number }>();
  rows.forEach((r) => { const k = r.teamKey!; const e = m.get(k) ?? { key: k, name: r.team!, count: 0 }; e.count++; m.set(k, e); });
  return [...m.values()].sort((a, b) => b.count - a.count).slice(0, n);
}

/**
 * Ranking de assessorias/equipes (oportunidade que o benchmark não tem). Duas metodologias separadas:
 *  - volume: concluintes registrados com o nome da equipe na prova;
 *  - eficiência: média das 3 melhores marcas por sexo na distância (exige ≥ 3 atletas), para tamanho não decidir sozinho.
 * Usa o nome da equipe informado NA PROVA (não vínculo atual) e não funde equipes parecidas.
 */
export async function teamRankings(def: DistanceDef, sex: "F" | "M", year: number | null) {
  const rows = (await loadRows()).filter((r) => r.teamKey && r.std === def.key && (!year || r.year === year));
  const groups = new Map<string, { name: string; finishers: number; times: number[]; events: Set<string> }>();
  for (const r of rows) {
    if (!r.finished) continue;
    const g = groups.get(r.teamKey!) ?? { name: r.team!, finishers: 0, times: [], events: new Set<string>() };
    g.finishers++;
    g.events.add(r.editionId);
    if (inPopulation(r) && r.sex === sex) g.times.push(r.timeMs!);
    groups.set(r.teamKey!, g);
  }
  const volume = [...groups.entries()].map(([key, g]) => ({ key, name: g.name, finishers: g.finishers, events: g.events.size })).sort((a, b) => b.finishers - a.finishers || a.name.localeCompare(b.name)).slice(0, 10);
  const efficiency = [...groups.entries()].filter(([, g]) => g.times.length >= 3).map(([key, g]) => {
    const top3 = [...g.times].sort((a, b) => a - b).slice(0, 3);
    return { key, name: g.name, avgTop3: Math.round(top3.reduce((a, b) => a + b, 0) / 3), athletes: g.times.length };
  }).sort((a, b) => a.avgTop3 - b.avgTop3 || a.name.localeCompare(b.name)).slice(0, 10);
  return { volume, efficiency, teams: groups.size };
}

/** "Provas do Top 100": onde as 100 melhores marcas foram feitas + percentis de pace. */
export async function top100Events(def: DistanceDef, sex: "F" | "M", year: number | null) {
  const pop = (await loadRows()).filter((r) => r.std === def.key && r.sex === sex && inPopulation(r) && (!year || r.year === year)).sort((a, b) => a.timeMs! - b.timeMs!);
  const top = pop.slice(0, 100);
  const by = new Map<string, { event: string; slug: string; year: number; uf: string | null; count: number }>();
  top.forEach((r) => { const e = by.get(r.editionId) ?? { event: r.event, slug: r.eventSlug, year: r.year, uf: r.eventUf, count: 0 }; e.count++; by.set(r.editionId, e); });
  const km = def.key === "5K" ? 5 : def.key === "10K" ? 10 : def.key === "HALF_MARATHON" ? 21.0975 : 42.195;
  const t = pop.map((r) => r.timeMs!);
  const pace = (q: number) => { const v = quantile(t, q); return v ? Math.round(v / 1000 / km) : null; };
  return {
    events: [...by.values()].sort((a, b) => b.count - a.count),
    topCount: top.length,
    percentiles: [{ l: "10º colocado", v: t.length >= 10 ? Math.round(t[9]! / 1000 / km) : null }, { l: "5% mais rápidos", v: pace(0.05) }, { l: "10% mais rápidos", v: pace(0.1) }, { l: "tempo do meio", v: pace(0.5) }],
    population: t.length,
  };
}

/** Compare seu tempo: posição e percentil na MESMA população do ranking (determinístico, sem IA). */
export async function compareTime(def: DistanceDef, sex: "F" | "M", age: string | null, timeMs: number) {
  const pop = (await loadRows()).filter((r) => r.std === def.key && r.sex === sex && inPopulation(r) && (!age || r.ageGroup === age)).map((r) => r.timeMs!);
  const faster = pop.filter((t) => t < timeMs).length;
  const equal = pop.filter((t) => t === timeMs).length;
  const slower = pop.length - faster - equal;
  return { population: pop.length, faster, equal, slower, position: faster + 1, percentile: pop.length ? Math.round((slower / pop.length) * 1000) / 10 : null, median: median(pop) };
}

/** Provas na base (para "recentes" e páginas de prova). */
export async function events() {
  const rows = await loadRows();
  const m = new Map<string, { slug: string; event: string; year: number; date: string | null; city: string | null; uf: string | null; finishers: number; dist: Map<string, number>; timing: string | null }>();
  rows.forEach((r) => {
    const e = m.get(r.editionId) ?? { slug: r.eventSlug, event: r.event, year: r.year, date: r.date, city: r.eventCity, uf: r.eventUf, finishers: 0, dist: new Map(), timing: r.timing };
    if (r.finished) { e.finishers++; e.dist.set(r.distanceLabel, (e.dist.get(r.distanceLabel) ?? 0) + 1); }
    m.set(r.editionId, e);
  });
  return [...m.values()].sort((a, b) => (b.date ?? "").localeCompare(a.date ?? "")).map((e) => ({ ...e, dist: [...e.dist.entries()].sort((a, b) => parseFloat(a[0]) - parseFloat(b[0])) }));
}

export async function searchAll(q: string) {
  const key = q.trim().toLowerCase().normalize("NFD").replace(/\p{M}/gu, "");
  if (key.length < 3) return { athletes: [], events: [] };
  const rows = await loadRows();
  const norm = (s: string) => s.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "");
  return {
    athletes: rows.filter((r) => norm(r.name).includes(key)).slice(0, 30),
    events: (await events()).filter((e) => norm(e.event).includes(key)).slice(0, 10),
  };
}

export async function eventDetail(slug: string, year: number) {
  const rows = (await loadRows()).filter((r) => r.eventSlug === slug && r.year === year);
  if (!rows.length) return null;
  const head = rows[0]!;
  const byDist = new Map<string, Row[]>();
  rows.forEach((r) => byDist.set(r.distanceLabel, [...(byDist.get(r.distanceLabel) ?? []), r]));
  const modalities = [...byDist.entries()].map(([label, rs]) => {
    const s = (sex: "F" | "M") => {
      const t = rs.filter((r) => r.finished && r.sex === sex && r.timeMs && r.sportClass === "OPEN").map((r) => r.timeMs!).sort((a, b) => a - b);
      return { best: t[0] ?? null, avg: t.length ? Math.round(t.reduce((a, b) => a + b, 0) / t.length) : null, total: rs.filter((r) => r.finished && r.sex === sex).length };
    };
    const classes = new Map<string, number>();
    rs.filter((r) => r.finished && r.sportClass !== "OPEN").forEach((r) => classes.set(r.sportClass, (classes.get(r.sportClass) ?? 0) + 1));
    return { label, std: rs[0]!.std, F: s("F"), M: s("M"), finishers: rs.filter((r) => r.finished).length, otherClasses: [...classes.entries()] };
  }).sort((a, b) => parseFloat(a.label) - parseFloat(b.label));
  return { event: head.event, slug, year, date: head.date, city: head.eventCity, uf: head.eventUf, timing: head.timing, modalities, rows };
}
