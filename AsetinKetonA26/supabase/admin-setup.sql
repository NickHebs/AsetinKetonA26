-- =====================================================================
-- Donner les droits d'administration à un compte (à coller dans le SQL Editor).
-- Remplace 'admin@exemple.com' par ton courriel, puis exécute.
-- Les droits sont stockés dans public.profiles.is_admin et vérifiés par la RLS.
-- =====================================================================

update public.profiles
set is_admin = true
where id in (
  select id from auth.users where email = 'niheb24@ulaval.ca'
);

-- Pour vérifier :
-- select p.display_name, p.is_admin
-- from public.profiles p
-- join auth.users u on u.id = p.id
-- where p.is_admin = true;
