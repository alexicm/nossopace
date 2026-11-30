-- 0012 · Provas do ano e do mês (com alcance: Brasil, região, estado ou cidade), leituras da IA e
-- marcas informadas pelo corredor quando a prova ainda não está na base.

create table public.featured_races (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(title) between 3 and 140),
  highlight text not null check (highlight in ('ANO','MES')),          -- prova do ano / prova do mês
  year smallint not null check (year between 2000 and 2100),
  month smallint check (month between 1 and 12),                        -- obrigatório para MES
  scope text not null check (scope in ('NACIONAL','REGIONAL','ESTADUAL','MUNICIPAL')),
  region text check (region in ('Norte','Nordeste','Centro-Oeste','Sudeste','Sul')),
  uf char(2),
  city text,
  event_date date,
  distances text[] not null default '{}',
  organizer text,
  registration_url text,
  website text,
  description text check (char_length(description) <= 1200),
  event_id uuid references public.race_events(id) on delete set null,
  position smallint not null default 0,
  status text not null default 'RASCUNHO' check (status in ('RASCUNHO','PUBLICADA','ARQUIVADA')),
  source text not null default 'manual' check (source in ('manual','ia')),
  intake_id uuid,
  created_by text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (highlight <> 'MES' or month is not null),
  check (scope <> 'REGIONAL' or region is not null),
  check (scope not in ('ESTADUAL','MUNICIPAL') or uf is not null),
  check (scope <> 'MUNICIPAL' or city is not null)
);
create trigger featured_races_touch before update on public.featured_races for each row execute function public.touch_updated_at();
create index featured_races_period_idx on public.featured_races (year, month, status);

-- Leituras da IA (texto + imagens → provas organizadas). Guardamos o texto e a saída para conferência e custo.
create table public.race_intakes (
  id uuid primary key default gen_random_uuid(),
  created_by text not null,
  input_text text,
  image_count smallint not null default 0,
  model text not null,
  output jsonb,
  tokens_in integer, tokens_out integer,
  status text not null check (status in ('OK','ERRO')),
  error text,
  created_at timestamptz not null default now()
);

-- Marca informada pelo corredor (prova não encontrada na base). Fica "em conferência" até a equipe decidir.
create table public.reported_marks (
  id uuid primary key default gen_random_uuid(),
  athlete_id uuid not null references public.athletes(id) on delete cascade,
  event_name text not null check (char_length(event_name) between 3 and 140),
  event_date date not null,
  city text, uf char(2),
  distance text not null check (distance in ('5K','10K','HALF_MARATHON','MARATHON','OUTRA')),
  distance_km numeric(6,3),
  time_ms bigint not null check (time_ms > 0),
  bib text check (char_length(bib) <= 12),
  proof_document_id uuid references public.athlete_documents(id) on delete set null,
  note text check (char_length(note) <= 500),
  status text not null default 'EM_CONFERENCIA' check (status in ('EM_CONFERENCIA','APROVADA','RECUSADA')),
  review_note text,
  reviewed_by text,
  reviewed_at timestamptz,
  result_id uuid references public.race_results(id) on delete set null,
  created_at timestamptz not null default now()
);
create index reported_marks_status_idx on public.reported_marks (status, created_at);
create index reported_marks_athlete_idx on public.reported_marks (athlete_id);

alter table public.featured_races enable row level security;
alter table public.race_intakes enable row level security;
alter table public.reported_marks enable row level security;
create policy featured_public_read on public.featured_races for select to anon, authenticated using (status = 'PUBLICADA');
create policy marks_self on public.reported_marks for select to authenticated
  using (athlete_id = (select athlete_id from public.profiles where id = auth.uid()));
