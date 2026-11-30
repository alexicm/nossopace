-- 0005 · Row Level Security
-- Princípio: tudo fechado por padrão. O worker usa conexão direta (dona das tabelas,
-- ignora RLS) ou service role. O público (anon) lê apenas dados PUBLICADOS.
-- Administração via public.admin_permissions + auth.uid().

create or replace function public.is_admin(min_role text default 'viewer')
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.admin_permissions p
    where p.user_id = auth.uid()
      and array_position(array['viewer','reviewer','data_editor','admin','owner'], p.role)
       >= array_position(array['viewer','reviewer','data_editor','admin','owner'], min_role)
  )
$$;

do $$
declare t text;
begin
  foreach t in array array[
    'admin_permissions','audit_logs','privacy_requests','data_sources','source_adapters','source_configurations',
    'extraction_jobs','extraction_checkpoints','extraction_logs','raw_documents','raw_results',
    'race_organizers','race_events','race_editions','race_distances','course_certifications',
    'athletes','athlete_aliases','teams','race_results','result_versions','race_splits','result_conflicts',
    'validation_rules','quality_issues','verification_evidence','verification_reviews',
    'ranking_rules','ranking_snapshots','ranking_entries','ranking_exclusions','personal_records',
    'coverage_metrics','ai_prompt_versions','ai_executions','ai_suggestions','ai_budgets']
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy %I on public.%I for select to authenticated using (public.is_admin(''viewer''))', t || '_admin_read', t);
  end loop;
end $$;

-- Leitura pública somente do que foi publicado.
create policy race_events_public_read on public.race_events for select to anon, authenticated
  using (exists (select 1 from public.race_editions e where e.event_id = race_events.id and e.published));
create policy race_editions_public_read on public.race_editions for select to anon, authenticated using (published);
create policy race_distances_public_read on public.race_distances for select to anon, authenticated
  using (exists (select 1 from public.race_editions e where e.id = edition_id and e.published));
create policy race_results_public_read on public.race_results for select to anon, authenticated
  using (exists (select 1 from public.race_editions e where e.id = edition_id and e.published));
create policy course_cert_public_read on public.course_certifications for select to anon, authenticated using (true);
create policy athletes_public_read on public.athletes for select to anon, authenticated using (indexable and merged_into is null);
create policy ranking_rules_public_read on public.ranking_rules for select to anon, authenticated using (status = 'ACTIVE');
create policy ranking_snapshots_public_read on public.ranking_snapshots for select to anon, authenticated using (published);
create policy ranking_entries_public_read on public.ranking_entries for select to anon, authenticated
  using (exists (select 1 from public.ranking_snapshots s where s.id = snapshot_id and s.published));
create policy coverage_public_read on public.coverage_metrics for select to anon, authenticated using (true);
create policy validation_rules_public_read on public.validation_rules for select to anon, authenticated using (true);

-- Escrita administrativa (o restante é feito pelo worker com privilégios de serviço).
create policy editions_admin_write on public.race_editions for update to authenticated using (public.is_admin('reviewer')) with check (public.is_admin('reviewer'));
create policy quality_issues_admin_write on public.quality_issues for update to authenticated using (public.is_admin('reviewer')) with check (public.is_admin('reviewer'));
create policy reviews_admin_insert on public.verification_reviews for insert to authenticated with check (public.is_admin('reviewer'));
create policy sources_admin_write on public.data_sources for all to authenticated using (public.is_admin('admin')) with check (public.is_admin('admin'));

-- Pedidos de privacidade: qualquer pessoa pode abrir; só admin lê.
create policy privacy_requests_insert on public.privacy_requests for insert to anon, authenticated with check (status = 'OPEN');

-- Dados de IA, raw e logs NUNCA são públicos (apenas a policy de admin acima).
