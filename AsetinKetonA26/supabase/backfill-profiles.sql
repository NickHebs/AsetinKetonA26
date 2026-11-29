-- =====================================================================
-- Crée le profil manquant pour TOUS les comptes déjà présents dans Auth.
-- À exécuter après schema.sql si des utilisateurs ont été créés avant le
-- trigger `on_auth_user_created` (cas fréquent avec une nouvelle DB).
-- Idempotent : peut être relancé sans risque.
-- =====================================================================

insert into public.profiles (id, display_name, idul, program)
select
  u.id,
  coalesce(
    nullif(trim(u.raw_user_meta_data ->> 'display_name'), ''),
    nullif(split_part(coalesce(u.email, ''), '@', 1), ''),
    'Personne'
  ) as display_name,
  nullif(u.raw_user_meta_data ->> 'idul', '') as idul,
  nullif(u.raw_user_meta_data ->> 'program', '') as program
from auth.users u
where not exists (
  select 1 from public.profiles p where p.id = u.id
)
on conflict (id) do nothing;

-- Optionnel : abonner tous les profils à toutes les pages existantes.
-- Décommente ce bloc si tu veux que le feed et le calendrier ne soient pas
-- vides pour un compte qui vient d'être créé.
--
-- insert into public.follows (user_id, organization_id)
-- select p.id, o.id
-- from public.profiles p
-- cross join public.organizations o
-- on conflict do nothing;

notify pgrst, 'reload schema';
