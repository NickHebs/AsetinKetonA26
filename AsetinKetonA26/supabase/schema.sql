-- Base Supabase: profils lies aux utilisateurs Auth.
-- Executer ce script dans le SQL Editor du projet Supabase.

create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

drop policy if exists "Users can view their own profile" on public.profiles;
create policy "Users can view their own profile"
  on public.profiles
  for select
  using ((select auth.uid()) = id);

drop policy if exists "Users can insert their own profile" on public.profiles;
create policy "Users can insert their own profile"
  on public.profiles
  for insert
  with check ((select auth.uid()) = id);

drop policy if exists "Users can update their own profile" on public.profiles;
create policy "Users can update their own profile"
  on public.profiles
  for update
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists set_profiles_updated_at on public.profiles;
create trigger set_profiles_updated_at
  before update on public.profiles
  for each row
  execute function public.set_updated_at();

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, nullif(new.raw_user_meta_data ->> 'display_name', ''));
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row
  execute function public.handle_new_user();

create table if not exists public.supabase_connection_tests (
  id uuid primary key default gen_random_uuid(),
  message text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop policy if exists "Users can view their own connection tests"
  on public.supabase_connection_tests;
drop policy if exists "Users can insert their own connection tests"
  on public.supabase_connection_tests;
drop policy if exists "Users can update their own connection tests"
  on public.supabase_connection_tests;
drop policy if exists "Users can delete their own connection tests"
  on public.supabase_connection_tests;

alter table public.supabase_connection_tests
  drop column if exists user_id;
alter table public.supabase_connection_tests enable row level security;

grant select, insert, update, delete
  on table public.supabase_connection_tests
  to anon, authenticated;

-- Temporary test table only: anonymous clients can read and modify every test row.
drop policy if exists "Anonymous CRUD for temporary connection tests"
  on public.supabase_connection_tests;
create policy "Anonymous CRUD for temporary connection tests"
  on public.supabase_connection_tests
  for all
  to anon, authenticated
  using (true)
  with check (true);

drop trigger if exists set_connection_tests_updated_at
  on public.supabase_connection_tests;
create trigger set_connection_tests_updated_at
  before update on public.supabase_connection_tests
  for each row
  execute function public.set_updated_at();
