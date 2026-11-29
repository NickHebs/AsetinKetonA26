-- Posts liés à un lieu de la carte.
-- A executer dans le SQL Editor de Supabase (idempotent).

alter table public.posts
  add column if not exists location_id uuid references public.locations(id) on delete set null;

create index if not exists posts_location_id_idx on public.posts (location_id);

-- Un membre peut rattacher un lieu a l'organisation qu'il a choisie,
-- pas seulement a la premiere organisation renvoyee par managed_org_id().
drop policy if exists locations_insert on public.locations;
create policy locations_insert on public.locations
  for insert to authenticated
  with check (
    public.is_admin()
    or (organization_id is not null and public.is_org_member(organization_id))
  );

drop policy if exists locations_update on public.locations;
create policy locations_update on public.locations
  for update to authenticated
  using (
    public.is_admin()
    or (organization_id is not null and public.is_org_member(organization_id))
  )
  with check (
    public.is_admin()
    or (organization_id is not null and public.is_org_member(organization_id))
  );

drop policy if exists locations_delete on public.locations;
create policy locations_delete on public.locations
  for delete to authenticated
  using (
    public.is_admin()
    or (organization_id is not null and public.is_org_member(organization_id))
  );

drop policy if exists locations_write on public.locations;

-- Rafraîchit le cache PostgREST pour que la nouvelle colonne soit visible tout de suite.
notify pgrst, 'reload schema';
