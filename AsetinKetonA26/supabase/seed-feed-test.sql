-- =====================================================================
-- Données de TEST pour le feed (à coller dans le SQL Editor Supabase).
-- 1. Crée d'abord ton compte (dans l'app ou Authentication > Users).
-- 2. Remplace 'alex@exemple.com' par ton courriel ci-dessous.
-- 3. Exécute ce script, puis retourne dans l'onglet Feed.
-- =====================================================================

-- Abonne ce compte à toutes les pages (sinon get_feed ne retourne rien).
with target_user as (
  select id from auth.users where email = 'alex@exemple.com'
)
insert into public.follows (user_id, organization_id)
select u.id, o.id
from target_user u
cross join public.organizations o
on conflict do nothing;

-- Une annonce publiée par AELIES (l'écriture via SQL Editor contourne la RLS).
with target_user as (
  select id from auth.users where email = 'alex@exemple.com'
)
insert into public.posts (organization_id, author_id, title, body)
select o.id, u.id,
       'Bienvenue à la rentrée !',
       'Retrouve toutes les activités de l''AELIES sur le campus.'
from target_user u
join public.organizations o on o.slug = 'aelies'
where not exists (
  select 1 from public.posts p
  where p.organization_id = o.id and p.title = 'Bienvenue à la rentrée !'
);

-- Un commentaire pour tester la modale (le compteur est mis à jour par trigger).
with target_user as (
  select id from auth.users where email = 'alex@exemple.com'
)
insert into public.comments (post_id, user_id, body)
select p.id, u.id, 'Super, hâte d''y être !'
from target_user u
join public.posts p on p.title = 'Bienvenue à la rentrée !'
where not exists (
  select 1 from public.comments c
  where c.post_id = p.id and c.body = 'Super, hâte d''y être !'
);

-- Donne à ce compte les droits de publication sur AELIES.
-- Sans ça, le bouton + n'apparaît pas : c'est le comportement d'un étudiant normal.
with target_user as (
  select id from auth.users where email = 'alex@exemple.com'
)
insert into public.organization_members (organization_id, user_id, role)
select o.id, u.id, 'owner'
from target_user u
join public.organizations o on o.slug = 'aelies'
on conflict do nothing;
