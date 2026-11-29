-- Droits API explicites et correction de la policy de mise à jour du profil.
-- À exécuter dans le SQL Editor (idempotent).
--
-- RLS ne REMPLACE PAS les privilèges PostgreSQL : une policy peut autoriser
-- une ligne, mais si le rôle `authenticated` n'a pas le droit SELECT/UPDATE
-- sur la table, PostgREST répond "permission denied for table ...".

grant usage on schema public to anon, authenticated, service_role;

-- Les policies RLS restent le vrai filtre de sécurité.
grant all on all tables in schema public to authenticated, service_role;
grant all on all sequences in schema public to authenticated, service_role;

-- Recherche de pages avant connexion.
grant select on public.organizations to anon;

-- Fonctions appelées par l'app.
grant execute on function public.get_feed(integer, timestamptz) to authenticated;
grant execute on function public.is_admin() to authenticated;
grant execute on function public.is_org_member(uuid) to authenticated;
grant execute on function public.managed_org_id() to authenticated;

-- Évite l'auto-référence dans la policy : is_admin() est SECURITY DEFINER,
-- donc la sous-requête ne retombe pas dans la RLS de profiles.
drop policy if exists profiles_update_own on public.profiles;
create policy profiles_update_own on public.profiles for update to authenticated
  using (id = auth.uid() or public.is_admin())
  with check (id = auth.uid() and is_admin = public.is_admin());

notify pgrst, 'reload schema';
