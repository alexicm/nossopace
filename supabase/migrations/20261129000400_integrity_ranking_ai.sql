-- 0004 · Integridade, rankings, cobertura e IA

-- Integridade ---------------------------------------------------------------
create table public.validation_rules (
  code text primary key,
  dimension text not null check (dimension in ('SOURCE','COURSE','RESULT','IDENTITY')),
  severity text not null check (severity in ('INFO','WARNING','ERROR','BLOCKER')),
  description text not null,
  active boolean not null default true
);

create table public.quality_issues (
  id uuid primary key default gen_random_uuid(),
  job_id uuid references public.extraction_jobs(id),
  result_id uuid references public.race_results(id) on delete cascade,
  edition_id uuid references public.race_editions(id),
  rule_code text not null references public.validation_rules(code),
  severity text not null check (severity in ('INFO','WARNING','ERROR','BLOCKER')),
  message text not null,
  details jsonb,
  status text not null default 'OPEN' check (status in ('OPEN','ACKNOWLEDGED','RESOLVED','FALSE_POSITIVE')),
  created_at timestamptz not null default now()
);
create index quality_issues_open_idx on public.quality_issues (status, severity);
create index quality_issues_result_idx on public.quality_issues (result_id);

create table public.verification_evidence (
  id uuid primary key default gen_random_uuid(),
  entity_type text not null,
  entity_id text not null,
  evidence_type text not null,
  url text,
  storage_path text,
  notes text,
  created_by text,
  created_at timestamptz not null default now()
);

create table public.verification_reviews (
  id uuid primary key default gen_random_uuid(),
  entity_type text not null,
  entity_id text not null,
  decision text not null check (decision in ('APPROVE','REJECT','REQUEST_CHANGES','PUBLISH','UNPUBLISH')),
  reviewer text not null,
  comment text,
  created_at timestamptz not null default now()
);

-- Rankings ---------------------------------------------------------------
create table public.ranking_rules (
  id text not null,                 -- ex.: 'nacional-open'
  version integer not null,
  definition jsonb not null,        -- RankingRule (ranking-engine), inclui metodologia
  methodology_md text not null,
  status text not null default 'ACTIVE' check (status in ('DRAFT','ACTIVE','RETIRED')),
  created_at timestamptz not null default now(),
  primary key (id, version)
);

create table public.ranking_snapshots (
  id uuid primary key default gen_random_uuid(),
  rule_id text not null,
  rule_version integer not null,
  scope jsonb not null,             -- distância, temporada, sexo, filtros
  generated_at timestamptz not null default now(),
  dataset_hash text not null,       -- hash das entradas: reprodutibilidade
  output_hash text not null,
  sources_used text[] not null,
  editions_used uuid[] not null,
  results_considered integer not null,
  results_eligible integer not null,
  exclusions_count integer not null,
  coverage jsonb not null,
  published boolean not null default false,
  foreign key (rule_id, rule_version) references public.ranking_rules(id, version)
);
create index ranking_snapshots_scope_idx on public.ranking_snapshots (rule_id, generated_at desc);

create table public.ranking_entries (
  snapshot_id uuid not null references public.ranking_snapshots(id) on delete cascade,
  position integer not null,
  tied boolean not null default false,
  competitor_key text not null,     -- athlete_id ou 'result:<id>' quando identidade não resolvida
  athlete_id uuid references public.athletes(id),
  result_id uuid not null references public.race_results(id),
  display_name text not null,
  time_ms bigint not null,
  time_basis text not null check (time_basis in ('official','gross','net','reported')),
  primary key (snapshot_id, position, competitor_key)
);

create table public.ranking_exclusions (
  snapshot_id uuid not null references public.ranking_snapshots(id) on delete cascade,
  result_id uuid not null references public.race_results(id),
  reason text not null,
  primary key (snapshot_id, result_id, reason)
);

create table public.personal_records (
  athlete_id uuid not null references public.athletes(id),
  standard_distance text not null check (standard_distance in ('5K','10K','HALF_MARATHON','MARATHON')),
  result_id uuid not null references public.race_results(id),
  time_ms bigint not null,
  time_basis text not null,
  computed_at timestamptz not null default now(),
  primary key (athlete_id, standard_distance)
);

-- Cobertura: "conhecido" vem do Discovery; "importado/elegível" do Silver.
create table public.coverage_metrics (
  id bigint generated always as identity primary key,
  computed_at timestamptz not null default now(),
  dimension text not null,          -- total | distance | state | season | timing_company
  dimension_value text,
  events_known integer,
  events_imported integer,
  events_eligible integer,
  results_known integer,            -- null quando não há denominador confiável
  results_imported integer,
  results_eligible integer,
  limitations text
);

-- IA ---------------------------------------------------------------------
create table public.ai_prompt_versions (
  agent text not null,
  version integer not null,
  prompt text not null,
  model text not null,
  created_at timestamptz not null default now(),
  primary key (agent, version)
);

create table public.ai_executions (
  id uuid primary key default gen_random_uuid(),
  agent text not null,
  prompt_version integer,
  model text not null,
  job_id uuid references public.extraction_jobs(id),
  source_id text references public.data_sources(id),
  input_hash text not null,
  cache_hit boolean not null default false,
  input_tokens integer not null default 0,
  output_tokens integer not null default 0,
  cost_usd numeric(12,6) not null default 0,
  status text not null check (status in ('OK','INVALID_OUTPUT','ERROR','BUDGET_EXCEEDED','SKIPPED')),
  error text,
  output jsonb,
  created_at timestamptz not null default now()
);
create index ai_executions_created_idx on public.ai_executions (created_at desc);
create index ai_executions_cache_idx on public.ai_executions (agent, input_hash) where status = 'OK';

create table public.ai_suggestions (
  id uuid primary key default gen_random_uuid(),
  execution_id uuid references public.ai_executions(id),
  agent text not null,
  target_type text not null,
  target_id text,
  suggestion jsonb not null,
  status text not null default 'PENDING' check (status in ('PENDING','ACCEPTED','REJECTED')),
  reviewed_by text,
  created_at timestamptz not null default now()
);

create table public.ai_budgets (
  scope text primary key check (scope in ('daily','monthly','per_job')),
  limit_usd numeric(12,4) not null,
  alert_at_pct integer not null default 80
);
insert into public.ai_budgets (scope, limit_usd) values ('per_job', 0.50), ('daily', 2.00), ('monthly', 30.00);

-- Regras de validação conhecidas (Integrity Engine)
insert into public.validation_rules (code, dimension, severity, description) values
 ('REQUIRED_FIELD_MISSING','RESULT','ERROR','Campo obrigatório ausente (nome, distância ou status).'),
 ('TIME_MISSING','RESULT','WARNING','Concluinte sem tempo informado.'),
 ('TIME_INVALID','RESULT','ERROR','Tempo fora do intervalo possível para a distância.'),
 ('TIME_FASTER_THAN_WORLD_BEST','RESULT','BLOCKER','Tempo mais rápido que a melhor marca mundial pedestre: possível cadeirante, distância errada ou erro.'),
 ('NET_GREATER_THAN_GROSS','RESULT','ERROR','Tempo líquido maior que o bruto.'),
 ('PACE_MISMATCH','RESULT','WARNING','Pace declarado incompatível com tempo e distância.'),
 ('RANK_INCONSISTENT','RESULT','WARNING','Classificação geral não acompanha a ordem dos tempos.'),
 ('RANK_DUPLICATED','RESULT','WARNING','Mesma posição atribuída a mais de um atleta sem empate de tempo.'),
 ('DUPLICATE_BIB','RESULT','ERROR','Número de peito repetido na mesma distância.'),
 ('DUPLICATE_RECORD','RESULT','WARNING','Registro duplicado na fonte.'),
 ('CATEGORY_UNRECOGNIZED','RESULT','WARNING','Categoria não reconhecida pela taxonomia; classe esportiva desconhecida.'),
 ('SEX_CATEGORY_CONFLICT','RESULT','ERROR','Sexo informado diverge do sexo da categoria.'),
 ('NON_RUNNING_MODALITY','RESULT','INFO','Modalidade não pedestre (cadeirante, desafio, kids...).'),
 ('STATISTICAL_OUTLIER','RESULT','WARNING','Tempo estatisticamente atípico na distância (sinalização, sem alteração).'),
 ('DISQUALIFIED','RESULT','INFO','Resultado desclassificado na fonte.'),
 ('COURSE_NOT_CERTIFIED','COURSE','INFO','Percurso sem certificação registrada.'),
 ('SOURCE_NOT_OFFICIAL','SOURCE','INFO','Fonte não é a oficial do evento.'),
 ('SOURCE_CHANGED','SOURCE','WARNING','Resultado mudou na fonte entre extrações.'),
 ('VOLUME_DIVERGENCE','SOURCE','ERROR','Total extraído diverge do total anunciado pela fonte.'),
 ('REPEATED_PAGE','SOURCE','ERROR','A fonte devolveu a mesma página repetida (paginação quebrada).'),
 ('EMPTY_PAGE','SOURCE','WARNING','Página vazia no meio da paginação.'),
 ('SCHEMA_CHANGED','SOURCE','BLOCKER','A estrutura da fonte mudou em relação à conhecida pelo adapter.'),
 ('IDENTITY_UNRESOLVED','IDENTITY','INFO','Resultado sem Athlete ID vinculado.');
