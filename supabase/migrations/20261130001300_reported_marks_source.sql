-- 0013 · Marca informada pelo corredor: categoria (o ranking separa feminino/masculino) e a fonte própria.
alter table public.reported_marks add column if not exists competitive_sex text not null default 'UNKNOWN' check (competitive_sex in ('F','M','UNKNOWN'));
alter table public.reported_marks add column if not exists in_ranking boolean not null default false;

insert into public.data_sources (id, name, kind, base_url, collection_policy, policy_reason, policy_reviewed_at, is_official, min_request_interval_ms)
values ('athlete_reported', 'Marca informada pelo corredor (conferida pela equipe)', 'other', null, 'ALLOWED',
        'O próprio corredor informa o tempo e anexa comprovante; só entra depois da conferência da equipe. Tempo marcado como "publicado" (sem base declarada).', now(), false, 250)
on conflict (id) do nothing;
