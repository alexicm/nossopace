import { computeRanking, DEFAULT_RULES, type RankableResult } from "./index";

/** Interface mínima de banco (a mesma de @trb/database, sem criar dependência entre pacotes). */
export interface SnapshotDb {
  query<T = Record<string, unknown>>(sql: string, params?: unknown[]): Promise<T[]>;
  transaction<T>(fn: (tx: SnapshotDb) => Promise<T>): Promise<T>;
}

/**
 * Carrega o Silver, calcula todos os rankings padrão e grava snapshots versionados (Gold).
 * onlyPublished: só edições publicadas (o que é público) — usado pelo painel.
 */
export async function buildRankings(db: SnapshotDb, opts: { publish?: boolean; onlyPublished?: boolean } = {}) {
  const rows = await db.query<Record<string, unknown>>(`
    select r.id, r.athlete_id, r.normalized_athlete_name, r.competitive_sex, r.sport_class, d.standard_distance,
           ed.event_date::text event_date, ed.id edition_id, e.name event_name, r.source_id, r.ranking_eligible,
           r.ineligibility_reasons, r.course_verification_status, r.official_time_ms, r.gross_time_ms, r.net_time_ms, r.reported_time_ms,
           r.original_team_name, r.age_group
      from race_results r join race_distances d on d.id = r.distance_id
      join race_editions ed on ed.id = r.edition_id join race_events e on e.id = ed.event_id
     where d.standard_distance is not null${opts.onlyPublished ? " and ed.published" : ""}`);
  const input: RankableResult[] = rows.map((r) => ({
    id: r.id as string,
    athleteId: (r.athlete_id as string) ?? null,
    displayName: r.normalized_athlete_name as string,
    sex: r.competitive_sex as RankableResult["sex"],
    sportClass: r.sport_class as RankableResult["sportClass"],
    standardDistance: r.standard_distance as RankableResult["standardDistance"],
    eventDate: (r.event_date as string) ?? null,
    editionId: r.edition_id as string,
    eventName: r.event_name as string,
    sourceId: r.source_id as string,
    eligible: r.ranking_eligible as boolean,
    reasons: (r.ineligibility_reasons as string[]) ?? [],
    courseStatus: r.course_verification_status as RankableResult["courseStatus"],
    times: { official: num(r.official_time_ms), gross: num(r.gross_time_ms), net: num(r.net_time_ms), reported: num(r.reported_time_ms) },
    teamName: (r.original_team_name as string) ?? null,
    ageGroup: (r.age_group as string) ?? null,
  }));

  const summary = [];
  for (const rule of DEFAULT_RULES) {
    await db.query(
      `insert into ranking_rules (id, version, definition, methodology_md) values ($1,$2,$3,$4) on conflict (id, version) do nothing`,
      [rule.id, rule.version, JSON.stringify(rule), rule.methodology]);
    const snap = computeRanking(rule, input);
    // Idempotente: mesmo dataset + mesma regra => não grava snapshot repetido.
    const existing = await db.query<{ id: string }>(`select id from ranking_snapshots where rule_id=$1 and rule_version=$2 and output_hash=$3`, [rule.id, rule.version, snap.outputHash]);
    let snapshotId = existing[0]?.id;
    if (!snapshotId) {
      snapshotId = await db.transaction(async (tx) => {
        const ins = await tx.query<{ id: string }>(
          `insert into ranking_snapshots (rule_id, rule_version, scope, dataset_hash, output_hash, sources_used, editions_used, results_considered, results_eligible, exclusions_count, coverage, published)
           values ($1,$2,$3,$4,$5,$6,$7::uuid[],$8,$9,$10,$11,$12) returning id`,
          [rule.id, rule.version, JSON.stringify(snap.scope), snap.datasetHash, snap.outputHash, snap.sourcesUsed, snap.editionsUsed, snap.resultsConsidered, snap.resultsEligible, snap.exclusions.length, JSON.stringify(snap.coverage), !!opts.publish]);
        const id = ins[0]!.id;
        for (const e of snap.entries) {
          await tx.query(`insert into ranking_entries (snapshot_id, position, tied, competitor_key, athlete_id, result_id, display_name, time_ms, time_basis) values ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
            [id, e.position, e.tied, e.competitorKey, e.athleteId, e.resultId, e.displayName, e.timeMs, e.timeBasis]);
        }
        for (const x of snap.exclusions) await tx.query(`insert into ranking_exclusions (snapshot_id, result_id, reason) values ($1,$2,$3) on conflict do nothing`, [id, x.resultId, x.reason]);
        return id;
      });
    } else if (opts.publish) await db.query(`update ranking_snapshots set published = true where id = $1`, [snapshotId]);
    summary.push({ rule: rule.id, entries: snap.entries.length, exclusions: snap.exclusions.length, outputHash: snap.outputHash.slice(0, 12), snapshotId, reused: !!existing[0] });
  }
  return summary;
}

const num = (v: unknown) => (v == null ? null : Number(v));
