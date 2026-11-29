-- La recherche de pages du feed est disponible avant la connexion.
-- A executer dans le SQL Editor de Supabase (idempotent).

drop policy if exists orgs_read_anon on public.organizations;
create policy orgs_read_anon on public.organizations
  for select to anon
  using (true);

notify pgrst, 'reload schema';
