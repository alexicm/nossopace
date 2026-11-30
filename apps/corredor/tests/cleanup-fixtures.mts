/** Remove contas e vínculos FIXTURE (@exemplo.test) e perfis de demonstração (@nossopace.invalid) do banco local. Rodar com o servidor parado. */
import { resolve } from "node:path";
import { createPgliteDb } from "@trb/database";
const db = await createPgliteDb(resolve(process.cwd(), "../../data/pglite-corredor"));
const ids = (await db.query<{ athlete_id: string }>(`select athlete_id from profiles where (email like '%@exemplo.test' or email like '%@nossopace.invalid') and athlete_id is not null`)).map((r) => r.athlete_id);
if (ids.length) {
  await db.query(`update race_results set athlete_id = null, identity_verification_status = 'PENDING' where athlete_id = any($1::uuid[])`, [ids]);
  await db.query(`delete from result_claims where athlete_id = any($1::uuid[])`, [ids]);
}
if (process.argv.includes("--purge")) {
  // Só banco LOCAL de demonstração: remove por completo as contas de teste e reconta o contador de fundadores.
  await db.query(`delete from sponsor_leads where email like '%@exemplo.test'`);
  await db.query(`delete from audit_logs where actor_id like '%@exemplo.test'`);
  await db.query(`delete from staff_members where email like '%@exemplo.test'`);
  await db.query(`delete from featured_races where created_by like '%@exemplo.test'`);
  await db.query(`delete from race_intakes where created_by like '%@exemplo.test'`);
  if (ids.length) {
    await db.query(`delete from athlete_documents where athlete_id = any($1::uuid[])`, [ids]);
    await db.query(`delete from document_folders where athlete_id = any($1::uuid[])`, [ids]);
  }
  const pids = (await db.query<{ id: string }>(`select id from profiles where (email like '%@exemplo.test' or email like '%@nossopace.invalid')`)).map((r) => r.id);
  await db.query(`delete from private_identities where profile_id = any($1::uuid[])`, [pids]);
  await db.query(`delete from consent_records where profile_id = any($1::uuid[])`, [pids]);
  await db.query(`delete from auth_sessions where profile_id = any($1::uuid[])`, [pids]);
  await db.query(`delete from profiles where id = any($1::uuid[])`, [pids]);
  if (ids.length) await db.query(`delete from athletes where id = any($1::uuid[])`, [ids]); // cascata: identidade, local, perfil, fotos, privacidade
  await db.query(`delete from auth_otp_codes where email like '%@exemplo.test'`);
  // Corridas de teste ("Fixture Corrida ...") criadas pelo painel: apaga resultados, importações e a corrida.
  const ED = `select ed.id from race_editions ed join race_events ev on ev.id = ed.event_id where ev.name like 'Fixture Corrida%'`;
  const RS = `select id from race_results where edition_id in (${ED})`;
  const JB = `select id from extraction_jobs where edition_id in (${ED}) or input_file_name like 'fixture-%'`;
  for (const sql of [
    `delete from ranking_entries where result_id in (${RS})`, `delete from ranking_exclusions where result_id in (${RS})`, `delete from personal_records where result_id in (${RS})`,
    `delete from result_conflicts where result_id in (${RS}) or other_result_id in (${RS})`, `delete from result_claims where result_id in (${RS})`,
    `delete from quality_issues where edition_id in (${ED}) or job_id in (${JB}) or result_id in (${RS})`, `delete from race_results where id in (${RS})`,
    `delete from course_certifications where distance_id in (select id from race_distances where edition_id in (${ED}))`, `delete from race_distances where edition_id in (${ED})`,
    `delete from raw_results where job_id in (${JB})`, `delete from raw_documents where job_id in (${JB})`, `delete from ai_executions where job_id in (${JB})`,
    `delete from extraction_jobs where id in (${JB})`, `delete from verification_reviews where entity_type = 'race_edition' and entity_id in (select id::text from (${ED}) x)`,
    `delete from race_editions where id in (${ED})`, `delete from race_events where name like 'Fixture Corrida%'`,
  ]) await db.query(sql).catch((e) => console.warn("cleanup:", String(e).slice(0, 120)));

  await db.query(`update founder_counter set issued = (select coalesce(max(founder_number), 0) from athlete_identities)`);
}
const n = await db.query<{ n: number }>(`select count(*)::int n from profiles where (email like '%@exemplo.test' or email like '%@nossopace.invalid')`);
if (process.argv.includes("--reset-rate-limits")) await db.query(`delete from rate_limits`);
console.log(`fixtures: ${n[0]!.n} contas, ${ids.length} atletas; vínculos de resultado desfeitos.`);
await db.close();
