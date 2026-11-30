-- 0011 · Painel de gestão: equipe com papéis, assessorias (com CNPJ opcional) e empresas parceiras.

-- Equipe: o login é por e-mail (código), então o papel é ligado ao e-mail.
-- Papéis iguais aos de admin_permissions (que segue para o RLS com Supabase Auth).
create table public.staff_members (
  email text primary key check (email = lower(email)),
  role text not null check (role in ('owner','admin','data_editor','reviewer','viewer')),
  active boolean not null default true,
  invited_by text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger staff_members_touch before update on public.staff_members for each row execute function public.touch_updated_at();

-- Assessorias, clubes e grupos de corrida. CNPJ opcional: quem tem e está ATIVO sobe de nível.
create table public.running_clubs (
  id uuid primary key default gen_random_uuid(),
  slug text unique,
  owner_profile_id uuid not null references public.profiles(id) on delete cascade,
  name text not null check (char_length(name) between 2 and 120),
  kind text not null default 'ASSESSORIA' check (kind in ('ASSESSORIA','CLUBE','GRUPO')),
  instagram text check (instagram ~ '^[A-Za-z0-9._]{1,30}$'),
  website text check (char_length(website) <= 200),
  members_range text check (members_range in ('1-20','21-50','51-150','151-500','500+')),
  training_cities text[] not null default '{}',
  -- responsável (sem CPF)
  contact_name text not null check (char_length(contact_name) between 3 and 120),
  contact_role text check (char_length(contact_role) <= 60),
  contact_email text not null,
  contact_phone text check (char_length(contact_phone) <= 20),
  -- endereço
  cep char(8),
  street text, number text, complement text, district text,
  city text not null, uf char(2) not null,
  -- CNPJ (dados públicos da Receita; só o que é útil, sem quadro de sócios)
  cnpj char(14) unique,
  cnpj_status text check (cnpj_status in ('ATIVA','NAO_ATIVA','NAO_ENCONTRADO','A_CONFERIR')),
  cnpj_data jsonb,
  cnpj_checked_at timestamptz,
  -- revisão
  status text not null default 'EM_ANALISE' check (status in ('EM_ANALISE','APROVADA','RECUSADA')),
  level text not null default 'CADASTRADA' check (level in ('CADASTRADA','APROVADA','CNPJ_VERIFICADO')),
  review_note text,
  reviewed_by text,
  reviewed_at timestamptz,
  terms_accepted_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger running_clubs_touch before update on public.running_clubs for each row execute function public.touch_updated_at();
create index running_clubs_status_idx on public.running_clubs (status, created_at desc);
create index running_clubs_owner_idx on public.running_clubs (owner_profile_id);

-- Liga a assessoria aos nomes de equipe que aparecem nos resultados (team_key normalizado).
create table public.running_club_aliases (
  team_key text primary key,
  club_id uuid not null references public.running_clubs(id) on delete cascade,
  created_by text,
  created_at timestamptz not null default now()
);

-- Empresas: dois caminhos (parceria com o Nosso Pace / apoio a atletas, em construção).
alter table public.sponsor_leads add column if not exists track text not null default 'parceria' check (track in ('parceria','apoio_atletas'));
alter table public.sponsor_leads add column if not exists cnpj char(14);
alter table public.sponsor_leads add column if not exists cnpj_data jsonb;
alter table public.sponsor_leads add column if not exists contact_role text;
alter table public.sponsor_leads add column if not exists owner_note text;
alter table public.sponsor_leads add column if not exists assigned_to text;
alter table public.sponsor_leads add column if not exists updated_at timestamptz not null default now();

alter table public.staff_members enable row level security;
alter table public.running_clubs enable row level security;
alter table public.running_club_aliases enable row level security;
-- staff_members: sem policy (só servidor).
create policy clubs_public_read on public.running_clubs for select to anon, authenticated using (status = 'APROVADA');
create policy clubs_owner on public.running_clubs for all to authenticated using (owner_profile_id = auth.uid()) with check (owner_profile_id = auth.uid());
create policy club_aliases_public_read on public.running_club_aliases for select to anon, authenticated
  using (exists (select 1 from public.running_clubs c where c.id = running_club_aliases.club_id and c.status = 'APROVADA'));
