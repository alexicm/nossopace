-- 0003 · Eventos, edições, distâncias, percursos, atletas (mínimo) e resultados (Silver)

create table public.race_organizers (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  website text,
  created_at timestamptz not null default now()
);

create table public.race_events (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  organizer_id uuid references public.race_organizers(id),
  city text,
  state char(2),
  country char(2) not null default 'BR',
  website text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger race_events_touch before update on public.race_events for each row execute function public.touch_updated_at();
create index race_events_name_trgm on public.race_events using gin (public.name_key(name) gin_trgm_ops);

create table public.race_editions (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.race_events(id),
  year integer not null check (year between 1900 and 2100),
  edition_number integer,
  event_date date,
  city text,
  state char(2),
  timing_company text,
  results_url text,
  registration_url text,
  status text not null default 'DISCOVERED' check (status in (
    'DISCOVERED','PENDING_REVIEW','SCHEDULED','CONFIRMED','COMPLETED','RESULTS_PENDING',
    'RESULTS_AVAILABLE','EXTRACTION_PENDING','IMPORTED','UPDATED','CANCELLED')),
  -- Publicação: resultados de fontes novas não são publicados automaticamente.
  published boolean not null default false,
  acquisition_score numeric(5,2),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (event_id, year, edition_number)
);
create unique index race_editions_event_year_uq on public.race_editions (event_id, year) where edition_number is null;
create trigger race_editions_touch before update on public.race_editions for each row execute function public.touch_updated_at();

create table public.race_distances (
  id uuid primary key default gen_random_uuid(),
  edition_id uuid not null references public.race_editions(id),
  source_key text not null,                   -- rótulo/código na fonte ("42K", "ACD 42K")
  label text not null,
  declared_distance_mm bigint check (declared_distance_mm > 0),
  standard_distance text check (standard_distance in ('5K','10K','HALF_MARATHON','MARATHON')),
  modality text not null default 'RUN' check (modality in ('RUN','WHEELCHAIR','HANDCYCLE','WALK','RELAY','KIDS','CHALLENGE','OTHER')),
  start_time timestamptz,
  created_at timestamptz not null default now(),
  unique (edition_id, source_key)
);

create table public.course_certifications (
  id uuid primary key default gen_random_uuid(),
  distance_id uuid not null references public.race_distances(id),
  status text not null check (status in ('CERTIFIED','NOT_CERTIFIED','UNKNOWN','EXPIRED')),
  certifying_body text,                       -- CBAt, World Athletics/AIMS
  certificate_number text,
  certified_distance_mm bigint,
  valid_from date,
  valid_until date,
  evidence_url text,
  evidence_storage_path text,
  notes text,
  verified_by text,
  created_at timestamptz not null default now()
);
create index course_certifications_distance_idx on public.course_certifications (distance_id, created_at desc);

-- Identidade esportiva (mínimo da Fase 1; resolução completa na Fase 6).
create table public.athletes (
  id uuid primary key default gen_random_uuid(),
  public_id text not null unique default substr(replace(gen_random_uuid()::text,'-',''),1,10),
  display_name text not null,
  name_key text not null,
  sex text check (sex in ('F','M','X','UNKNOWN')),
  birth_year integer,
  nationality char(2),
  state char(2),
  city text,
  verification_status text not null default 'PENDING' check (verification_status in ('PENDING','VALIDATED','CONFLICTED','REJECTED','UNDER_REVIEW','CORRECTED')),
  indexable boolean not null default true,
  merged_into uuid references public.athletes(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index athletes_name_trgm on public.athletes using gin (name_key gin_trgm_ops);

create table public.athlete_aliases (
  id uuid primary key default gen_random_uuid(),
  athlete_id uuid not null references public.athletes(id),
  alias text not null,
  alias_key text not null,
  source_id text references public.data_sources(id),
  created_at timestamptz not null default now(),
  unique (athlete_id, alias_key)
);

create table public.teams (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  team_key text not null,
  team_type text not null default 'UNKNOWN' check (team_type in ('ASSESSORIA','CLUBE','EQUIPE_COMPETITIVA','COMUNIDADE','ACADEMIA','GRUPO_INFORMAL','UNKNOWN')),
  city text,
  state char(2),
  created_at timestamptz not null default now()
);

-- Silver: resultado normalizado. Um registro por participação.
create table public.race_results (
  id uuid primary key default gen_random_uuid(),
  edition_id uuid not null references public.race_editions(id),
  distance_id uuid not null references public.race_distances(id),
  source_id text not null references public.data_sources(id),
  external_result_id text,
  -- chave natural de deduplicação dentro da fonte (bib ou id externo ou hash de atributos)
  natural_key text not null,
  athlete_id uuid references public.athletes(id),

  original_athlete_name text not null,
  normalized_athlete_name text not null,
  athlete_name_key text not null,
  bib_number text,

  competitive_sex text not null default 'UNKNOWN' check (competitive_sex in ('F','M','X','UNKNOWN')),
  original_category text,
  normalized_category text,
  division text not null default 'UNKNOWN' check (division in ('ELITE','GENERAL','AGE_GROUP','UNKNOWN')),
  sport_class text not null default 'UNKNOWN' check (sport_class in ('OPEN','WHEELCHAIR','HANDCYCLE','VISUAL_IMPAIRMENT','HEARING_IMPAIRMENT','INTELLECTUAL_IMPAIRMENT','LIMB_IMPAIRMENT','OTHER_PARA','UNKNOWN')),
  age_group text,
  age_at_event smallint,
  birth_year smallint,
  nationality text,
  athlete_city text,
  athlete_state text,

  original_team_name text,
  team_key text,
  team_id uuid references public.teams(id),

  gross_time_ms bigint check (gross_time_ms > 0),
  net_time_ms bigint check (net_time_ms > 0),
  official_time_ms bigint check (official_time_ms > 0),
  reported_time_ms bigint check (reported_time_ms > 0), -- publicado sem base declarada (bruto/líquido)
  time_precision_ms integer,
  pace_seconds_per_km integer,

  overall_rank integer check (overall_rank > 0),
  gender_rank integer check (gender_rank > 0),
  category_rank integer check (category_rank > 0),

  finish_status text not null check (finish_status in ('FINISHED','DNS','DNF','DSQ','UNKNOWN')),

  source_verification_status text not null default 'PENDING' check (source_verification_status in ('PENDING','VALIDATED','CONFLICTED','REJECTED','UNDER_REVIEW','CORRECTED')),
  course_verification_status text not null default 'UNKNOWN' check (course_verification_status in ('CERTIFIED','NOT_CERTIFIED','UNKNOWN','EXPIRED')),
  result_verification_status text not null default 'PENDING' check (result_verification_status in ('PENDING','VALIDATED','CONFLICTED','REJECTED','UNDER_REVIEW','CORRECTED')),
  identity_verification_status text not null default 'PENDING' check (identity_verification_status in ('PENDING','VALIDATED','CONFLICTED','REJECTED','UNDER_REVIEW','CORRECTED')),

  ranking_eligible boolean not null default false,
  ineligibility_reasons text[] not null default '{}',
  quality_score numeric(5,2),

  source_url text not null,
  source_record_hash text not null,
  content_hash text not null,
  raw_result_id uuid references public.raw_results(id),
  last_job_id uuid references public.extraction_jobs(id),
  adapter_id text not null,
  adapter_version text not null,
  version integer not null default 1,
  extracted_at timestamptz not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  unique (source_id, distance_id, natural_key)
);
create index race_results_distance_time_idx on public.race_results (distance_id, coalesce(official_time_ms, net_time_ms, gross_time_ms, reported_time_ms));
create index race_results_name_trgm on public.race_results using gin (athlete_name_key gin_trgm_ops);
create index race_results_edition_idx on public.race_results (edition_id);
create index race_results_eligible_idx on public.race_results (ranking_eligible) where ranking_eligible;
create trigger race_results_touch before update on public.race_results for each row execute function public.touch_updated_at();

-- Histórico: nenhuma alteração sobrescreve silenciosamente um resultado.
create table public.result_versions (
  id bigint generated always as identity primary key,
  result_id uuid not null references public.race_results(id) on delete cascade,
  version integer not null,
  snapshot jsonb not null,
  content_hash text not null,
  change_reason text not null,
  job_id uuid references public.extraction_jobs(id),
  created_at timestamptz not null default now(),
  unique (result_id, version)
);

create table public.race_splits (
  id bigint generated always as identity primary key,
  result_id uuid not null references public.race_results(id) on delete cascade,
  split_label text not null,
  split_distance_mm bigint,
  elapsed_ms bigint,
  unique (result_id, split_label)
);

create table public.result_conflicts (
  id uuid primary key default gen_random_uuid(),
  result_id uuid references public.race_results(id),
  other_result_id uuid references public.race_results(id),
  conflict_type text not null check (conflict_type in ('SOURCE_CHANGED','CROSS_SOURCE_DIVERGENCE','DUPLICATE_BIB','DUPLICATE_RECORD','RANK_INCONSISTENT')),
  details jsonb not null,
  status text not null default 'OPEN' check (status in ('OPEN','RESOLVED','IGNORED')),
  resolution text,
  created_at timestamptz not null default now(),
  resolved_at timestamptz
);
