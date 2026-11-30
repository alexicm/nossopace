-- 0001 · Fundação: extensões, utilitários, governança
-- Running Data Platform · TOP RESULTS BR

create extension if not exists pg_trgm;
create extension if not exists unaccent;

-- unaccent() não é IMMUTABLE; este wrapper permite índices e colunas geradas.
create or replace function public.immutable_unaccent(text)
returns text language sql immutable parallel safe strict as
$$ select public.unaccent('public.unaccent'::regdictionary, $1) $$;

create or replace function public.name_key(text)
returns text language sql immutable parallel safe strict as
$$ select trim(regexp_replace(lower(public.immutable_unaccent($1)), '[^a-z0-9]+', ' ', 'g')) $$;

create or replace function public.touch_updated_at()
returns trigger language plpgsql as
$$ begin new.updated_at = now(); return new; end $$;

-- Governança -------------------------------------------------------------

create table public.admin_permissions (
  user_id uuid primary key,
  role text not null check (role in ('owner','admin','data_editor','reviewer','viewer')),
  granted_by uuid,
  created_at timestamptz not null default now()
);
comment on table public.admin_permissions is 'Papéis administrativos do Running Data OS (user_id = auth.users.id).';

create table public.audit_logs (
  id bigint generated always as identity primary key,
  actor_type text not null check (actor_type in ('user','worker','ai_agent','system')),
  actor_id text,
  action text not null,
  entity_type text not null,
  entity_id text,
  before jsonb,
  after jsonb,
  correlation_id text,
  created_at timestamptz not null default now()
);
create index audit_logs_entity_idx on public.audit_logs (entity_type, entity_id);
create index audit_logs_created_idx on public.audit_logs (created_at desc);

create table public.privacy_requests (
  id uuid primary key default gen_random_uuid(),
  request_type text not null check (request_type in ('access','correction','removal','opposition','portability')),
  status text not null default 'OPEN' check (status in ('OPEN','IN_REVIEW','DONE','REJECTED')),
  subject_reference text not null, -- referência pública (ex.: id de resultado); nunca CPF
  description text,
  resolution text,
  created_at timestamptz not null default now(),
  resolved_at timestamptz
);
