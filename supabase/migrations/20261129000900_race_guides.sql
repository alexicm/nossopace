-- 0009 · Guias editoriais de provas (ex.: "as 20 melhores maratonas do Brasil").
-- É curadoria (opinião), separada dos resultados oficiais. Uma entrada pode apontar para um race_event
-- (ex.: "10K da Maratona do Rio" → evento Maratona do Rio) ou ficar sem vínculo quando o nome é genérico.

create table public.race_guides (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  title text not null,
  year integer not null check (year between 2000 and 2100),
  criteria text,
  calendar_note text,
  source_note text,
  published boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger race_guides_touch before update on public.race_guides for each row execute function public.touch_updated_at();

create table public.race_guide_entries (
  id uuid primary key default gen_random_uuid(),
  guide_id uuid not null references public.race_guides(id) on delete cascade,
  category text not null check (category in ('5K','10K','HALF_MARATHON','MARATHON')),
  position smallint not null check (position between 1 and 100),
  label text not null check (char_length(label) <= 120),
  city text,
  state char(2),
  rp_rating smallint check (rp_rating between 1 and 5),     -- perfil de recorde pessoal (1 a 5 estrelas)
  highlight text check (char_length(highlight) <= 300),
  event_id uuid references public.race_events(id),
  created_at timestamptz not null default now(),
  unique (guide_id, category, position)
);
create index race_guide_entries_event_idx on public.race_guide_entries (event_id);

alter table public.race_guides enable row level security;
alter table public.race_guide_entries enable row level security;
create policy race_guides_public_read on public.race_guides for select to anon, authenticated using (published);
create policy race_guide_entries_public_read on public.race_guide_entries for select to anon, authenticated
  using (exists (select 1 from public.race_guides g where g.id = race_guide_entries.guide_id and g.published));
