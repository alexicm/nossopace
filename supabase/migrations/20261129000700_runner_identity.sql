-- 0007 · Produto do corredor: contas, identidade esportiva, perfil, arquivos, consentimentos, leads
-- O Athlete ID é public.athletes (mesma tabela da Running Data Platform): resultados importados
-- poderão ser reivindicados por este registro, nunca associados só pelo nome.

-- Contas (modo local). Com Supabase Auth, profiles.id = auth.users.id e estas tabelas de auth local ficam vazias.
create table public.profiles (
  id uuid primary key default gen_random_uuid(),
  email text not null,
  email_verified_at timestamptz,
  full_name text,
  athlete_id uuid unique references public.athletes(id),
  onboarding_step smallint not null default 1 check (onboarding_step between 1 and 7),
  status text not null default 'ONBOARDING' check (status in ('ONBOARDING','ACTIVE','SUSPENDED','DELETION_REQUESTED')),
  invite_code text not null unique default substr(replace(gen_random_uuid()::text,'-',''),1,8),
  invited_by_code text,
  acquisition jsonb not null default '{}'::jsonb, -- UTMs/origem, sem dados pessoais
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index profiles_email_uq on public.profiles (lower(email));
create trigger profiles_touch before update on public.profiles for each row execute function public.touch_updated_at();

create table public.auth_otp_codes (
  id uuid primary key default gen_random_uuid(),
  email text not null,
  code_hmac text not null,
  purpose text not null default 'login' check (purpose in ('login','signup')),
  expires_at timestamptz not null,
  attempts smallint not null default 0,
  consumed_at timestamptz,
  created_at timestamptz not null default now()
);
create index auth_otp_email_idx on public.auth_otp_codes (lower(email), created_at desc);

create table public.auth_sessions (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles(id) on delete cascade,
  token_hmac text not null unique,
  expires_at timestamptz not null,
  revoked_at timestamptz,
  created_at timestamptz not null default now()
);

create table public.rate_limits (
  key text not null,
  window_start timestamptz not null,
  hits integer not null default 0,
  primary key (key, window_start)
);

-- Dados privados: nunca acessíveis pelo cliente (RLS sem policy). CPF só como HMAC + 2 últimos dígitos.
create table public.private_identities (
  profile_id uuid primary key references public.profiles(id) on delete cascade,
  cpf_hmac text not null unique,
  cpf_last2 char(2) not null,
  birth_date date not null,
  created_at timestamptz not null default now()
);

alter table public.athletes add column if not exists sport_name text;
alter table public.athletes add column if not exists slug text unique;

-- Identidade esportiva (credencial privada, não é documento civil).
create sequence public.registration_seq start 1;
create table public.founder_counter (id smallint primary key default 1 check (id = 1), issued integer not null default 0, cap integer not null default 10000);
insert into public.founder_counter (id) values (1);

create table public.athlete_identities (
  athlete_id uuid primary key references public.athletes(id) on delete cascade,
  registration_number text not null unique,  -- público, independente do CPF
  registration_seq bigint not null unique,
  founder_number integer unique check (founder_number between 1 and 10000),
  verification_token text not null unique,   -- opaco, revogável (QR)
  token_revoked_at timestamptz,
  status text not null default 'ACTIVE' check (status in ('ACTIVE','SUSPENDED','REVOKED')),
  issued_at timestamptz not null default now(),
  entry_year smallint not null default extract(year from now())::smallint
);

create table public.athlete_locations (
  athlete_id uuid primary key references public.athletes(id) on delete cascade,
  cep_prefix char(5),                         -- só os 5 primeiros dígitos; CEP completo não é guardado
  city text not null,
  uf char(2) not null,
  region text not null,
  ibge_code integer,
  source text not null check (source in ('viacep','manual')),
  updated_at timestamptz not null default now()
);

create table public.athlete_sports_profiles (
  athlete_id uuid primary key references public.athletes(id) on delete cascade,
  distances text[] not null default '{}',
  experience_level text check (experience_level in ('INICIANTE','INTERMEDIARIO','AVANCADO','ELITE')),
  goals text[] not null default '{}',
  club_name text,
  updated_at timestamptz not null default now()
);

create table public.athlete_photos (
  id uuid primary key default gen_random_uuid(),
  athlete_id uuid not null references public.athletes(id) on delete cascade,
  storage_path text not null,
  mime text not null check (mime in ('image/jpeg','image/png','image/webp')),
  width integer, height integer,
  is_current boolean not null default true,
  created_at timestamptz not null default now()
);
create unique index athlete_photos_current_uq on public.athlete_photos (athlete_id) where is_current;

create table public.privacy_preferences (
  athlete_id uuid primary key references public.athletes(id) on delete cascade,
  public_profile boolean not null default false,
  show_photo boolean not null default false,
  show_city boolean not null default true,
  indexable boolean not null default false,
  marketing_opt_in boolean not null default false,
  updated_at timestamptz not null default now()
);

create table public.consent_records (
  id bigint generated always as identity primary key,
  profile_id uuid not null references public.profiles(id) on delete cascade,
  kind text not null check (kind in ('terms','privacy','marketing','age_18')),
  version text not null,
  granted boolean not null,
  created_at timestamptz not null default now()
);

create table public.document_folders (
  id uuid primary key default gen_random_uuid(),
  athlete_id uuid not null references public.athletes(id) on delete cascade,
  slug text not null,
  name text not null,
  position smallint not null,
  system boolean not null default true,
  unique (athlete_id, slug)
);

create table public.athlete_documents (
  id uuid primary key default gen_random_uuid(),
  athlete_id uuid not null references public.athletes(id) on delete cascade,
  folder_id uuid not null references public.document_folders(id),
  name text not null,
  storage_path text not null,
  mime text not null,
  byte_size integer not null check (byte_size between 1 and 10485760),
  sha256 text not null,
  issued_at date,
  valid_until date,
  created_at timestamptz not null default now(),
  deleted_at timestamptz
);
create index athlete_documents_folder_idx on public.athlete_documents (athlete_id, folder_id) where deleted_at is null;

-- Reivindicação de resultados importados (Fase 6; estrutura pronta, sem fluxo automático).
create table public.result_claims (
  id uuid primary key default gen_random_uuid(),
  athlete_id uuid not null references public.athletes(id),
  result_id uuid not null references public.race_results(id),
  status text not null default 'PENDING' check (status in ('PENDING','EVIDENCE_REQUESTED','APPROVED','REJECTED')),
  evidence jsonb,
  reviewed_by text,
  created_at timestamptz not null default now(),
  unique (athlete_id, result_id)
);

create table public.sponsor_leads (
  id uuid primary key default gen_random_uuid(),
  company text not null,
  contact_name text not null,
  email text not null,
  phone text,
  company_size text,
  interest text[] not null default '{}',
  message text,
  status text not null default 'NEW' check (status in ('NEW','CONTACTED','QUALIFIED','CLOSED')),
  created_at timestamptz not null default now()
);

-- Analytics próprio (sem dados pessoais: só ids anônimos de sessão).
create table public.analytics_events (
  id bigint generated always as identity primary key,
  name text not null,
  anon_id text,
  props jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index analytics_events_name_idx on public.analytics_events (name, created_at);

-- Emissão atômica: número de registro (sequência) + vaga de fundador (contador com trava de linha).
create or replace function public.issue_athlete_identity(p_athlete uuid, p_token text)
returns public.athlete_identities language plpgsql as $$
declare
  v_seq bigint;
  v_founder integer;
  v_reg text;
  v_row public.athlete_identities;
begin
  select * into v_row from public.athlete_identities where athlete_id = p_athlete;
  if found then return v_row; end if; -- idempotente
  v_seq := nextval('public.registration_seq');
  update public.founder_counter set issued = issued + 1 where id = 1 and issued < cap returning issued into v_founder;
  -- Número público: ano + sequência + dígito verificador (mod 11). Ex.: 26-000123-4
  v_reg := to_char(now(), 'YY') || '-' || lpad(v_seq::text, 6, '0') || '-' ||
           (((v_seq * 7 + extract(year from now())::bigint) % 11) % 10)::text;
  insert into public.athlete_identities (athlete_id, registration_number, registration_seq, founder_number, verification_token)
  values (p_athlete, v_reg, v_seq, v_founder, p_token) returning * into v_row;
  return v_row;
end $$;

do $$
declare t text;
begin
  foreach t in array array['profiles','auth_otp_codes','auth_sessions','rate_limits','private_identities','founder_counter',
    'athlete_identities','athlete_locations','athlete_sports_profiles','athlete_photos','privacy_preferences','consent_records',
    'document_folders','athlete_documents','result_claims','sponsor_leads','analytics_events']
  loop
    execute format('alter table public.%I enable row level security', t);
  end loop;
end $$;

-- Com Supabase Auth: o próprio usuário lê/edita só o que é seu. private_identities, auth_* e rate_limits: sem policy (só servidor).
create policy profiles_self on public.profiles for select to authenticated using (id = auth.uid());
create policy identities_self on public.athlete_identities for select to authenticated using (athlete_id = (select athlete_id from public.profiles where id = auth.uid()));
create policy locations_self on public.athlete_locations for select to authenticated using (athlete_id = (select athlete_id from public.profiles where id = auth.uid()));
create policy sports_self on public.athlete_sports_profiles for all to authenticated using (athlete_id = (select athlete_id from public.profiles where id = auth.uid())) with check (athlete_id = (select athlete_id from public.profiles where id = auth.uid()));
create policy photos_self on public.athlete_photos for select to authenticated using (athlete_id = (select athlete_id from public.profiles where id = auth.uid()));
create policy privacy_self on public.privacy_preferences for all to authenticated using (athlete_id = (select athlete_id from public.profiles where id = auth.uid())) with check (athlete_id = (select athlete_id from public.profiles where id = auth.uid()));
create policy folders_self on public.document_folders for select to authenticated using (athlete_id = (select athlete_id from public.profiles where id = auth.uid()));
create policy documents_self on public.athlete_documents for select to authenticated using (athlete_id = (select athlete_id from public.profiles where id = auth.uid()) and deleted_at is null);
create policy founder_counter_read on public.founder_counter for select to anon, authenticated using (true);
create policy sponsor_leads_insert on public.sponsor_leads for insert to anon, authenticated with check (status = 'NEW');
