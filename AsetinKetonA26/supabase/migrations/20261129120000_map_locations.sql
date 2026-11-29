-- Carte : liaison evenements <-> lieux et politiques RLS sur locations.
-- A executer dans le SQL Editor de Supabase (idempotent).

alter table public.events
  add column if not exists location_id uuid references public.locations(id) on delete set null;

create index if not exists events_location_id_idx on public.events (location_id);

-- Compatible avec profiles.role et avec profiles.is_admin.
create or replace function public.is_admin()
returns boolean
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_role text;
  v_flag boolean;
begin
  if auth.uid() is null then
    return false;
  end if;

  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'profiles' and column_name = 'role'
  ) then
    select "role" into v_role from public.profiles where id = auth.uid();
    return coalesce(v_role = 'admin', false);
  end if;

  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'profiles' and column_name = 'is_admin'
  ) then
    select is_admin into v_flag from public.profiles where id = auth.uid();
    return coalesce(v_flag, false);
  end if;

  return false;
end;
$$;

-- Organisation geree par l'utilisateur connecte, sinon null.
create or replace function public.managed_org_id()
returns uuid
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_org uuid;
  v_role text;
begin
  if auth.uid() is null then
    return null;
  end if;

  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'profiles' and column_name = 'organization_id'
  ) then
    select organization_id into v_org from public.profiles where id = auth.uid();

    if exists (
      select 1 from information_schema.columns
      where table_schema = 'public' and table_name = 'profiles' and column_name = 'role'
    ) then
      select "role" into v_role from public.profiles where id = auth.uid();
    end if;

    if v_org is not null and coalesce(v_role, '') in ('page_manager', 'admin') then
      return v_org;
    end if;
  end if;

  if to_regclass('public.organization_members') is not null then
    select m.organization_id into v_org
      from public.organization_members m
     where m.user_id = auth.uid()
     limit 1;

    if v_org is not null then
      return v_org;
    end if;
  end if;

  return null;
end;
$$;

grant execute on function public.is_admin() to authenticated;
grant execute on function public.managed_org_id() to authenticated;

alter table public.locations enable row level security;

drop policy if exists locations_read on public.locations;
create policy locations_read on public.locations
  for select to authenticated
  using (
    is_active
    or public.is_admin()
    or (organization_id is not null and organization_id = public.managed_org_id())
  );

drop policy if exists locations_insert on public.locations;
create policy locations_insert on public.locations
  for insert to authenticated
  with check (
    public.is_admin()
    or (organization_id is not null and organization_id = public.managed_org_id())
  );

drop policy if exists locations_update on public.locations;
create policy locations_update on public.locations
  for update to authenticated
  using (
    public.is_admin()
    or (organization_id is not null and organization_id = public.managed_org_id())
  )
  with check (
    public.is_admin()
    or (organization_id is not null and organization_id = public.managed_org_id())
  );

drop policy if exists locations_delete on public.locations;
create policy locations_delete on public.locations
  for delete to authenticated
  using (
    public.is_admin()
    or (organization_id is not null and organization_id = public.managed_org_id())
  );

drop policy if exists locations_write on public.locations;
