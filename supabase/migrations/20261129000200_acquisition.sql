-- 0002 · Aquisição: fontes, adapters, configurações, jobs, checkpoints, camada Bronze

create table public.data_sources (
  id text primary key,                         -- ex.: 'sporttimer', 'runking'
  name text not null,
  kind text not null check (kind in ('timing_company','organizer','federation','registration_platform','aggregator','manual_upload','other')),
  base_url text,
  -- Política de coleta: BLOCKED impede requisições automatizadas no motor.
  collection_policy text not null default 'UNREVIEWED'
    check (collection_policy in ('ALLOWED','LICENSED','MANUAL_UPLOAD_ONLY','BLOCKED','UNREVIEWED')),
  policy_reason text,
  policy_evidence_url text,                    -- termos de uso / robots / contrato
  policy_reviewed_at timestamptz,
  robots_txt_snapshot text,
  min_request_interval_ms integer not null default 3000 check (min_request_interval_ms >= 250),
  max_concurrency integer not null default 1 check (max_concurrency between 1 and 8),
  reliability_score numeric(5,2) check (reliability_score between 0 and 100),
  is_official boolean not null default false,
  contact_notes text,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger data_sources_touch before update on public.data_sources for each row execute function public.touch_updated_at();

create table public.source_adapters (
  id text not null,
  version text not null,
  description text,
  strategy text not null check (strategy in ('api','file','http_json','html_static','browser','pdf','ai_assisted')),
  changelog text,
  status text not null default 'ACTIVE' check (status in ('ACTIVE','DEPRECATED','ROLLED_BACK','DRAFT')),
  health_score numeric(5,2),
  created_at timestamptz not null default now(),
  primary key (id, version)
);

-- Configurações declarativas (Extractor Studio). Imutáveis por versão.
create table public.source_configurations (
  id uuid primary key default gen_random_uuid(),
  source_id text not null references public.data_sources(id),
  name text not null,
  version integer not null check (version > 0),
  adapter_id text not null,
  config jsonb not null,
  config_hash text not null,
  status text not null default 'DRAFT' check (status in ('DRAFT','APPROVED','ACTIVE','RETIRED')),
  created_by text,
  approved_by text,
  created_at timestamptz not null default now(),
  unique (source_id, name, version)
);

create table public.extraction_jobs (
  id uuid primary key default gen_random_uuid(),
  source_id text not null references public.data_sources(id),
  adapter_id text not null,
  adapter_version text not null,
  configuration_id uuid references public.source_configurations(id),
  input_url text,
  input_file_name text,
  status text not null default 'PENDING'
    check (status in ('PENDING','RUNNING','PAUSED','CANCELLED','FAILED','COMPLETED','BLOCKED')),
  mode text not null default 'full' check (mode in ('sample','full','reprocess')),
  sample_limit integer,
  parent_job_id uuid references public.extraction_jobs(id),
  edition_id uuid,
  stats jsonb not null default '{}'::jsonb,
  error text,
  requested_by text,
  correlation_id text not null default gen_random_uuid()::text,
  started_at timestamptz,
  finished_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index extraction_jobs_status_idx on public.extraction_jobs (status, created_at desc);
create trigger extraction_jobs_touch before update on public.extraction_jobs for each row execute function public.touch_updated_at();

-- Checkpoint persistente por (job, partição). Partição = distância/modalidade/arquivo.
create table public.extraction_checkpoints (
  job_id uuid not null references public.extraction_jobs(id) on delete cascade,
  partition_key text not null,
  cursor text,
  pages_done integer not null default 0,
  records_done integer not null default 0,
  last_page_hash text,
  completed boolean not null default false,
  expected_total integer,
  updated_at timestamptz not null default now(),
  primary key (job_id, partition_key)
);

create table public.extraction_logs (
  id bigint generated always as identity primary key,
  job_id uuid not null references public.extraction_jobs(id) on delete cascade,
  level text not null check (level in ('debug','info','warn','error')),
  code text,
  message text not null,
  data jsonb,
  created_at timestamptz not null default now()
);
create index extraction_logs_job_idx on public.extraction_logs (job_id, id);

-- Bronze: documento bruto (página HTML/JSON/arquivo) exatamente como coletado.
create table public.raw_documents (
  id uuid primary key default gen_random_uuid(),
  job_id uuid not null references public.extraction_jobs(id),
  source_id text not null references public.data_sources(id),
  partition_key text not null,
  page_cursor text,
  url text not null,
  content_type text,
  content_sha256 text not null,
  byte_size integer not null,
  storage_path text,              -- Supabase Storage (bucket raw-documents) quando grande
  body text,                      -- conteúdo inline quando pequeno e textual
  adapter_id text not null,
  adapter_version text not null,
  fetched_at timestamptz not null default now(),
  retention_until date
);
create index raw_documents_job_idx on public.raw_documents (job_id, partition_key);
create index raw_documents_hash_idx on public.raw_documents (content_sha256);

-- Bronze: registro bruto (uma linha da fonte), antes da normalização.
create table public.raw_results (
  id uuid primary key default gen_random_uuid(),
  job_id uuid not null references public.extraction_jobs(id),
  raw_document_id uuid references public.raw_documents(id),
  source_id text not null references public.data_sources(id),
  partition_key text not null,
  record jsonb not null,
  record_sha256 text not null,
  normalization_status text not null default 'PENDING' check (normalization_status in ('PENDING','NORMALIZED','FAILED','SKIPPED')),
  normalization_error text,
  created_at timestamptz not null default now(),
  unique (job_id, record_sha256)
);
create index raw_results_source_hash_idx on public.raw_results (source_id, record_sha256);
