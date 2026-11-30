import "server-only";
import { db, publishedFilter } from "./db";

export const DISTANCES = [
  { slug: "5k", key: "5K", label: "5 km" },
  { slug: "10k", key: "10K", label: "10 km" },
  { slug: "meia-maratona", key: "HALF_MARATHON", label: "Meia maratona" },
  { slug: "maratona", key: "MARATHON", label: "Maratona" },
] as const;

export async function coverage() {
  const d = await db();
  const pf = publishedFilter();
  const [row] = await d.query<{ events_known: number; events_imported: number; results_imported: number; results_eligible: number; sources: number; states: number }>(`
    select
      (select count(*)::int from race_events) events_known,
      (select count(distinct ed.event_id)::int from race_editions ed where ${pf} and exists (select 1 from race_results r where r.edition_id = ed.id)) events_imported,
      (select count(*)::int from race_results r join race_editions ed on ed.id = r.edition_id where ${pf}) results_imported,
      (select count(*)::int from race_results r join race_editions ed on ed.id = r.edition_id where ${pf} and r.ranking_eligible) results_eligible,
      (select count(distinct r.source_id)::int from race_results r) sources,
      (select count(distinct ed.state)::int from race_editions ed where ${pf}) states
  `);
  const [last] = await d.query<{ last: string | null }>(`select max(finished_at)::text last from extraction_jobs where status = 'COMPLETED'`);
  return { ...row!, lastUpdate: last?.last ?? null };
}

export async function latestSnapshot(ruleId: string) {
  const d = await db();
  const [snap] = await d.query<Record<string, unknown>>(
    `select s.*, r.methodology_md, r.definition from ranking_snapshots s join ranking_rules r on r.id = s.rule_id and r.version = s.rule_version
      where s.rule_id = $1 ${process.env.NODE_ENV === "production" ? "and s.published" : ""} order by s.generated_at desc limit 1`, [ruleId]);
  if (!snap) return null;
  const entries = await d.query<Record<string, unknown>>(
    `select e.*, r.original_team_name team, r.age_group, r.original_category, r.athlete_city, r.athlete_state, r.course_verification_status,
            ev.name event_name, ev.slug event_slug, ed.year, ed.event_date::text event_date
       from ranking_entries e join race_results r on r.id = e.result_id
       join race_editions ed on ed.id = r.edition_id join race_events ev on ev.id = ed.event_id
      where e.snapshot_id = $1 order by e.position, e.competitor_key limit 1000`, [snap.id]);
  const exclusions = await d.query<{ reason: string; n: number }>(
    `select reason, count(*)::int n from ranking_exclusions where snapshot_id = $1 group by reason order by n desc`, [snap.id]);
  return { snap, entries, exclusions };
}

export async function editions() {
  const d = await db();
  return d.query<Record<string, unknown>>(`
    select ev.slug, ev.name, ed.id, ed.year, ed.edition_number, ed.event_date::text event_date, ed.city, ed.state, ed.timing_company, ed.published,
           (select count(*)::int from race_results r where r.edition_id = ed.id) results,
           (select string_agg(label, ' · ' order by declared_distance_mm) from race_distances d where d.edition_id = ed.id) distances
      from race_editions ed join race_events ev on ev.id = ed.event_id
     where ${publishedFilter()} order by ed.event_date desc nulls last`);
}
