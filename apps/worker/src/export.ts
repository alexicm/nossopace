import { writeFileSync } from "node:fs";
import { join } from "node:path";
import type { Db } from "@trb/database";

const COLUMNS = [
  "result_id", "event", "year", "distance", "athlete_name", "bib_number", "competitive_sex", "original_category", "normalized_category",
  "sport_class", "age_group", "team", "athlete_city", "athlete_state", "gross_time_ms", "net_time_ms", "official_time_ms", "reported_time_ms",
  "overall_rank", "gender_rank", "category_rank", "finish_status", "result_verification_status", "ranking_eligible", "ineligibility_reasons",
  "source_id", "source_url", "source_record_hash", "adapter", "version",
];

/** Exporta resultados com origem e rastreabilidade. Nunca inclui dados privados (não existem no Silver). */
export async function exportResults(db: Db, scope: string, dir: string): Promise<string[]> {
  const where = scope === "all" ? "" : "where r.last_job_id = $1";
  const rows = await db.query<Record<string, unknown>>(
    `select r.id result_id, e.name event, ed.year, d.label distance, r.original_athlete_name athlete_name, r.bib_number, r.competitive_sex,
            r.original_category, r.normalized_category, r.sport_class, r.age_group, r.original_team_name team, r.athlete_city, r.athlete_state,
            r.gross_time_ms, r.net_time_ms, r.official_time_ms, r.reported_time_ms, r.overall_rank, r.gender_rank, r.category_rank,
            r.finish_status, r.result_verification_status, r.ranking_eligible, array_to_string(r.ineligibility_reasons, '|') ineligibility_reasons,
            r.source_id, r.source_url, r.source_record_hash, r.adapter_id || '@' || r.adapter_version adapter, r.version
       from race_results r join race_editions ed on ed.id = r.edition_id join race_events e on e.id = ed.event_id join race_distances d on d.id = r.distance_id
       ${where} order by e.name, d.label, coalesce(r.official_time_ms, r.net_time_ms, r.gross_time_ms, r.reported_time_ms) nulls last`,
    scope === "all" ? [] : [scope]);
  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  const base = join(dir, `resultados-${scope === "all" ? "todos" : scope.slice(0, 8)}-${stamp}`);
  const esc = (v: unknown) => {
    const s = v == null ? "" : String(v);
    return /[",\n;]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  writeFileSync(`${base}.csv`, "﻿" + [COLUMNS.join(","), ...rows.map((r) => COLUMNS.map((c) => esc(r[c])).join(","))].join("\n"));
  writeFileSync(`${base}.json`, JSON.stringify({ exportedAt: new Date().toISOString(), count: rows.length, notice: "Dados de origem pública com rastreabilidade (source_url, source_record_hash). Uso sujeito à política de privacidade.", results: rows }, null, 2));
  return [`${base}.csv`, `${base}.json`];
}
