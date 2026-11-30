import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { canonicalJson, slugify, type JobStatus } from "@trb/shared";
import type {
  Checkpoint,
  EventMetadata,
  ExtractionPartition,
  ImportRow,
  ImportSummary,
  JobRecord,
  PipelineStore,
  RawDocument,
  SourceRecord,
  StoredRawResult,
} from "@trb/extraction-engine";
import type { QualityIssue } from "@trb/integrity-engine";
import type { Db } from "./db";

const INLINE_LIMIT = 512 * 1024;

/** Implementação do PipelineStore sobre Postgres/Supabase ou PGlite. */
export class PgPipelineStore implements PipelineStore {
  constructor(private readonly db: Db, private readonly opts: { rawDir?: string } = {}) {}

  async getSource(id: string): Promise<SourceRecord | null> {
    const r = await this.db.query<{ id: string; name: string; collection_policy: SourceRecord["policy"]; policy_reason: string | null; min_request_interval_ms: number; is_official: boolean }>(
      `select id, name, collection_policy, policy_reason, min_request_interval_ms, is_official from data_sources where id = $1`, [id]);
    const s = r[0];
    return s ? { id: s.id, name: s.name, policy: s.collection_policy, policyReason: s.policy_reason, minIntervalMs: s.min_request_interval_ms, isOfficial: s.is_official } : null;
  }

  async createJob(i: Parameters<PipelineStore["createJob"]>[0]): Promise<JobRecord> {
    const r = await this.db.query<{ id: string }>(
      `insert into extraction_jobs (source_id, adapter_id, adapter_version, mode, sample_limit, input_url, input_file_name)
       values ($1,$2,$3,$4,$5,$6,$7) returning id`,
      [i.sourceId, i.adapterId, i.adapterVersion, i.mode, i.sampleLimit, i.inputUrl, i.inputFileName]);
    await this.audit("worker", "job.create", "extraction_job", r[0]!.id, null, i);
    return (await this.getJob(r[0]!.id))!;
  }

  async getJob(id: string): Promise<JobRecord | null> {
    const r = await this.db.query<Record<string, unknown>>(`select * from extraction_jobs where id = $1`, [id]);
    const j = r[0];
    if (!j) return null;
    return {
      id: j.id as string, sourceId: j.source_id as string, adapterId: j.adapter_id as string, adapterVersion: j.adapter_version as string,
      status: j.status as JobStatus, mode: j.mode as JobRecord["mode"], sampleLimit: (j.sample_limit as number) ?? null,
      inputUrl: (j.input_url as string) ?? null, inputFileName: (j.input_file_name as string) ?? null,
      editionId: (j.edition_id as string) ?? null, stats: (j.stats as Record<string, unknown>) ?? {},
    };
  }

  async setJobStatus(id: string, status: JobStatus, patch: { error?: string | null; stats?: Record<string, unknown>; editionId?: string } = {}) {
    await this.db.query(
      `update extraction_jobs set status = $2,
         error = case when $3::boolean then $4 else error end,
         stats = coalesce($5::jsonb, stats),
         edition_id = coalesce($6::uuid, edition_id),
         started_at = case when $2 = 'RUNNING' and started_at is null then now() else started_at end,
         finished_at = case when $2 in ('COMPLETED','FAILED','CANCELLED','BLOCKED') then now() else null end
       where id = $1`,
      [id, status, patch.error !== undefined, patch.error ?? null, patch.stats ? JSON.stringify(patch.stats) : null, patch.editionId ?? null]);
  }

  async log(jobId: string, level: "debug" | "info" | "warn" | "error", message: string, code?: string, data?: unknown) {
    await this.db.query(`insert into extraction_logs (job_id, level, code, message, data) values ($1,$2,$3,$4,$5)`,
      [jobId, level, code ?? null, message, data === undefined ? null : JSON.stringify(data)]);
  }

  async getCheckpoint(jobId: string, partitionKey: string): Promise<Checkpoint | null> {
    const r = await this.db.query<Record<string, unknown>>(`select * from extraction_checkpoints where job_id=$1 and partition_key=$2`, [jobId, partitionKey]);
    const c = r[0];
    return c ? { partitionKey, cursor: (c.cursor as string) ?? null, pagesDone: c.pages_done as number, recordsDone: c.records_done as number, lastPageHash: (c.last_page_hash as string) ?? null, completed: c.completed as boolean, expectedTotal: (c.expected_total as number) ?? null } : null;
  }

  async saveCheckpoint(jobId: string, cp: Checkpoint) {
    await this.db.query(
      `insert into extraction_checkpoints (job_id, partition_key, cursor, pages_done, records_done, last_page_hash, completed, expected_total, updated_at)
       values ($1,$2,$3,$4,$5,$6,$7,$8, now())
       on conflict (job_id, partition_key) do update set cursor=excluded.cursor, pages_done=excluded.pages_done, records_done=excluded.records_done,
         last_page_hash=excluded.last_page_hash, completed=excluded.completed, expected_total=excluded.expected_total, updated_at=now()`,
      [jobId, cp.partitionKey, cp.cursor, cp.pagesDone, cp.recordsDone, cp.lastPageHash, cp.completed, cp.expectedTotal]);
  }

  async saveRawPage(jobId: string, sourceId: string, partitionKey: string, cursor: string | null, doc: RawDocument & { sha256: string; adapterId: string; adapterVersion: string }, records: Array<{ record: Record<string, unknown>; sha256: string }>): Promise<number> {
    let storagePath: string | null = null;
    const inline = doc.inlineText != null && doc.inlineText.length <= INLINE_LIMIT ? doc.inlineText : null;
    if (inline === null && this.opts.rawDir) {
      mkdirSync(this.opts.rawDir, { recursive: true });
      const p = join(this.opts.rawDir, doc.sha256);
      writeFileSync(p, doc.bytes);
      storagePath = `local:${p}`;
    }
    return this.db.transaction(async (tx) => {
      const existing = await tx.query<{ id: string }>(`select id from raw_documents where job_id=$1 and partition_key=$2 and content_sha256=$3`, [jobId, partitionKey, doc.sha256]);
      const docId = existing[0]?.id ?? (await tx.query<{ id: string }>(
        `insert into raw_documents (job_id, source_id, partition_key, page_cursor, url, content_type, content_sha256, byte_size, storage_path, body, adapter_id, adapter_version, retention_until)
         values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12, (now() + interval '3 years')::date) returning id`,
        [jobId, sourceId, partitionKey, cursor, doc.url, doc.contentType, doc.sha256, doc.bytes.byteLength, storagePath, inline, doc.adapterId, doc.adapterVersion]))[0]!.id;
      let inserted = 0;
      for (const r of records) {
        const res = await tx.query<{ id: string }>(
          `insert into raw_results (job_id, raw_document_id, source_id, partition_key, record, record_sha256)
           values ($1,$2,$3,$4,$5,$6) on conflict (job_id, record_sha256) do nothing returning id`,
          [jobId, docId, sourceId, partitionKey, JSON.stringify(r.record), r.sha256]);
        inserted += res.length;
      }
      return inserted;
    });
  }

  async listRawResults(jobId: string): Promise<StoredRawResult[]> {
    const r = await this.db.query<{ id: string; partition_key: string; record: Record<string, unknown> | string; record_sha256: string; url: string }>(
      `select rr.id, rr.partition_key, rr.record, rr.record_sha256, d.url
         from raw_results rr join raw_documents d on d.id = rr.raw_document_id
        where rr.job_id = $1 order by d.fetched_at, rr.created_at, rr.id`, [jobId]);
    return r.map((x) => ({ id: x.id, partitionKey: x.partition_key, record: typeof x.record === "string" ? JSON.parse(x.record) : x.record, recordSha256: x.record_sha256, rawDocumentUrl: x.url }));
  }

  async markRawNormalization(items: Array<{ id: string; status: "NORMALIZED" | "FAILED" | "SKIPPED"; error?: string }>) {
    for (const i of items) await this.db.query(`update raw_results set normalization_status=$2, normalization_error=$3 where id=$1`, [i.id, i.status, i.error ?? null]);
  }

  async upsertEdition(sourceId: string, event: EventMetadata, partitions: ExtractionPartition[], declaredMm: Record<string, number | null>) {
    return this.db.transaction(async (tx) => {
      const slug = slugify(event.eventKey);
      const ev = await tx.query<{ id: string }>(
        `insert into race_events (slug, name, city, state) values ($1,$2,$3,$4)
         on conflict (slug) do update set name = excluded.name returning id`, [slug, event.eventName, event.city ?? null, event.state ?? null]);
      const eventId = ev[0]!.id;
      let ed = await tx.query<{ id: string }>(`select id from race_editions where event_id=$1 and year=$2 and edition_number is not distinct from $3`, [eventId, event.year, event.editionNumber ?? null]);
      if (!ed[0]) {
        ed = await tx.query<{ id: string }>(
          `insert into race_editions (event_id, year, edition_number, event_date, city, state, timing_company, results_url, status)
           values ($1,$2,$3,$4,$5,$6,$7,$8,'IMPORTED') returning id`,
          [eventId, event.year, event.editionNumber ?? null, event.eventDate ?? null, event.city ?? null, event.state ?? null, event.timingCompany ?? null, event.resultsUrl ?? null]);
      } else {
        await tx.query(`update race_editions set status = 'UPDATED' where id = $1`, [ed[0].id]);
      }
      const editionId = ed[0]!.id;
      const distanceIds: Record<string, string> = {};
      for (const p of partitions) {
        const mm = declaredMm[p.distanceKey] ?? null;
        const std = mm === 5_000_000 ? "5K" : mm === 10_000_000 ? "10K" : mm === 21_097_500 ? "HALF_MARATHON" : mm === 42_195_000 ? "MARATHON" : null;
        const d = await tx.query<{ id: string }>(
          `insert into race_distances (edition_id, source_key, label, declared_distance_mm, standard_distance)
           values ($1,$2,$3,$4,$5)
           on conflict (edition_id, source_key) do update set declared_distance_mm = coalesce(excluded.declared_distance_mm, race_distances.declared_distance_mm),
             standard_distance = coalesce(excluded.standard_distance, race_distances.standard_distance)
           returning id`, [editionId, p.distanceKey, p.distanceLabel, mm, std]);
        distanceIds[p.distanceKey] = d[0]!.id;
      }
      void sourceId;
      return { editionId, distanceIds };
    });
  }

  async importResults(jobId: string, editionId: string, distanceIds: Record<string, string>, rows: ImportRow[]): Promise<ImportSummary> {
    const summary: ImportSummary = { inserted: 0, updated: 0, unchanged: 0, conflicts: 0 };
    await this.db.transaction(async (tx) => {
      for (const row of rows) {
        const r = row.result;
        const distanceId = distanceIds[r.distanceKey];
        if (!distanceId) throw new Error(`distância ${r.distanceKey} sem id`);
        const existing = await tx.query<{ id: string; content_hash: string; version: number }>(
          `select id, content_hash, version from race_results where source_id=$1 and distance_id=$2 and natural_key=$3`, [r.sourceId, distanceId, row.naturalKey]);
        const cols = resultColumns(r, row, jobId);
        let resultId: string;
        if (!existing[0]) {
          const names = Object.keys(cols);
          const ins = await tx.query<{ id: string }>(
            `insert into race_results (edition_id, distance_id, natural_key, ${names.join(", ")}, version)
             values ($1,$2,$3, ${names.map((_, i) => `$${i + 4}`).join(", ")}, 1) returning id`,
            [editionId, distanceId, row.naturalKey, ...Object.values(cols)]);
          resultId = ins[0]!.id;
          await tx.query(`insert into result_versions (result_id, version, snapshot, content_hash, change_reason, job_id) values ($1,1,$2,$3,'INITIAL_IMPORT',$4)`,
            [resultId, canonicalJson(r), r.contentHash, jobId]);
          summary.inserted++;
        } else if (existing[0].content_hash === r.contentHash) {
          resultId = existing[0].id;
          await tx.query(`update race_results set last_job_id=$2, ranking_eligible=$3, ineligibility_reasons=$4, result_verification_status=$5 where id=$1`,
            [resultId, jobId, row.eligible, row.reasons, r.resultVerificationStatus]);
          summary.unchanged++;
        } else {
          // Mudança na fonte: nova versão + conflito para revisão. Nada é sobrescrito em silêncio.
          resultId = existing[0].id;
          const v = existing[0].version + 1;
          const names = Object.keys(cols);
          await tx.query(`update race_results set ${names.map((n, i) => `${n} = $${i + 2}`).join(", ")}, version = ${v} where id = $1`, [resultId, ...Object.values(cols)]);
          await tx.query(`insert into result_versions (result_id, version, snapshot, content_hash, change_reason, job_id) values ($1,$2,$3,$4,'SOURCE_CHANGED',$5)`,
            [resultId, v, canonicalJson(r), r.contentHash, jobId]);
          await tx.query(`insert into result_conflicts (result_id, conflict_type, details) values ($1,'SOURCE_CHANGED',$2)`,
            [resultId, JSON.stringify({ previousHash: existing[0].content_hash, newHash: r.contentHash, jobId, version: v })]);
          summary.updated++;
          summary.conflicts++;
        }
        await tx.query(`delete from quality_issues where result_id=$1 and status='OPEN'`, [resultId]);
        for (const i of row.issues) {
          if (i.severity === "INFO" && i.ruleCode !== "NON_RUNNING_MODALITY" && i.ruleCode !== "DISQUALIFIED") continue;
          await tx.query(`insert into quality_issues (job_id, result_id, edition_id, rule_code, severity, message, details) values ($1,$2,$3,$4,$5,$6,$7)`,
            [jobId, resultId, editionId, i.ruleCode, i.severity, i.message, i.details ? JSON.stringify(i.details) : null]);
        }
      }
    });
    return summary;
  }

  async saveJobIssues(jobId: string, editionId: string | null, issues: QualityIssue[]) {
    for (const i of issues) {
      if (i.index !== undefined) continue; // issues de registro já foram gravadas com o resultado
      await this.db.query(`insert into quality_issues (job_id, edition_id, rule_code, severity, message, details) values ($1,$2,$3,$4,$5,$6)`,
        [jobId, editionId, i.ruleCode, i.severity, i.message, i.details ? JSON.stringify(i.details) : null]);
    }
  }

  async audit(actorType: string, action: string, entityType: string, entityId: string | null, before: unknown, after: unknown) {
    await this.db.query(`insert into audit_logs (actor_type, action, entity_type, entity_id, before, after) values ($1,$2,$3,$4,$5,$6)`,
      [actorType, action, entityType, entityId, before == null ? null : JSON.stringify(before), after == null ? null : JSON.stringify(after)]);
  }
}

function resultColumns(r: ImportRow["result"], row: ImportRow, jobId: string): Record<string, unknown> {
  return {
    source_id: r.sourceId, external_result_id: r.externalResultId,
    original_athlete_name: r.originalAthleteName, normalized_athlete_name: r.normalizedAthleteName, athlete_name_key: r.athleteNameKey,
    bib_number: r.bibNumber, competitive_sex: r.competitiveSex, original_category: r.originalCategory, normalized_category: r.normalizedCategory,
    division: r.division, sport_class: r.sportClass, age_group: r.ageGroup, age_at_event: r.ageAtEvent, birth_year: r.birthYear,
    nationality: r.nationality, athlete_city: r.athleteCity, athlete_state: r.athleteState,
    original_team_name: r.originalTeamName, team_key: r.teamKey,
    gross_time_ms: r.grossTimeMs, net_time_ms: r.netTimeMs, official_time_ms: r.officialTimeMs, reported_time_ms: r.reportedTimeMs,
    time_precision_ms: r.timePrecisionMs, pace_seconds_per_km: r.paceSecondsPerKm,
    overall_rank: r.overallRank, gender_rank: r.genderRank, category_rank: r.categoryRank, finish_status: r.finishStatus,
    source_verification_status: r.sourceVerificationStatus, course_verification_status: r.courseVerificationStatus,
    result_verification_status: r.resultVerificationStatus, identity_verification_status: r.identityVerificationStatus,
    ranking_eligible: row.eligible, ineligibility_reasons: row.reasons,
    source_url: r.sourceUrl, source_record_hash: r.sourceRecordHash, content_hash: r.contentHash, raw_result_id: row.rawResultId,
    last_job_id: jobId, adapter_id: r.adapterId, adapter_version: r.adapterVersion, extracted_at: r.extractedAt,
  };
}
