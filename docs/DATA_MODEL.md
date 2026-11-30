# Modelo de dados

Migrations em `supabase/migrations` (ordem por nome). Todas as tabelas têm RLS.

## Camadas
- **Bronze**: `raw_documents` (documento como coletado, sha256, URL, versão do adapter, retenção 3 anos), `raw_results` (registro bruto, `unique(job_id, record_sha256)`).
- **Silver**: `race_results` (modelo canônico), `result_versions` (todas as versões), `result_conflicts`, `quality_issues`.
- **Gold**: `ranking_snapshots`, `ranking_entries`, `ranking_exclusions`, `personal_records`, `coverage_metrics`.

## Diagrama (essencial)
```mermaid
erDiagram
  data_sources ||--o{ extraction_jobs : "coleta"
  extraction_jobs ||--o{ extraction_checkpoints : ""
  extraction_jobs ||--o{ raw_documents : ""
  raw_documents ||--o{ raw_results : ""
  race_events ||--o{ race_editions : ""
  race_editions ||--o{ race_distances : ""
  race_distances ||--o{ course_certifications : ""
  race_distances ||--o{ race_results : ""
  raw_results ||--o| race_results : "origem"
  race_results ||--o{ result_versions : ""
  race_results ||--o{ quality_issues : ""
  athletes ||--o{ race_results : "opcional"
  ranking_rules ||--o{ ranking_snapshots : ""
  ranking_snapshots ||--o{ ranking_entries : ""
  ranking_snapshots ||--o{ ranking_exclusions : ""
```

## Unidades e convenções
- Tempo: `bigint` ms (`gross_time_ms`, `net_time_ms`, `official_time_ms`, `reported_time_ms`) + `time_precision_ms`.
- Distância: `bigint` **mm** (`21_097_500` = meia). `standard_distance` só agrupa; certificação fica em `course_certifications`.
- Desconhecido = `null` / `UNKNOWN`. Nada é inventado.
- Deduplicação: `unique(source_id, distance_id, natural_key)`; `natural_key` = id externo, peito ou (marcado `attr:`) nome+tempo+categoria.
- Conceitos separados: resultado importado (`race_results`), validado (`result_verification_status`), elegível (`ranking_eligible`), atleta identificado (`athletes`), verificado (`athletes.verification_status`), conta (Supabase Auth — ainda não usada).

## Tabelas por fase
Criadas: aquisição, eventos, resultados, integridade, rankings, IA, governança, `athletes`/`athlete_aliases`/`teams` (mínimo).
Não criadas ainda (fases futuras): `private_identities`, `result_claims`, `identity_conflicts`, `identity_merge_history`, `team_memberships`, `team_claims`, `coaches`, patrocínios.
