-- =====================================================================
-- Campus Laval app : schéma Supabase
-- À coller dans le SQL Editor de Supabase (dans l'ordre).
-- =====================================================================

-- ---------- 1. IDENTITÉ ET RÔLES ----------

create table public.profiles (
  id           uuid primary key references auth.users(id) on delete cascade,
  display_name text not null default '',
  avatar_url   text,
  idul         text unique,
  program      text,
  is_admin     boolean not null default false,
  created_at   timestamptz not null default now()
);

create table public.organizations (
  id          uuid primary key default gen_random_uuid(),
  name        text not null,
  slug        text not null unique,
  description text,
  category    text not null check (category in
              ('association','cafeteria','lieu','activite','service','autre')),
  avatar_url  text,
  cover_url   text,
  is_verified boolean not null default false,
  created_at  timestamptz not null default now()
);

create table public.organization_members (
  organization_id uuid not null references public.organizations(id) on delete cascade,
  user_id         uuid not null references public.profiles(id) on delete cascade,
  role            text not null default 'editor' check (role in ('owner','editor')),
  created_at      timestamptz not null default now(),
  primary key (organization_id, user_id)
);
create index on public.organization_members (user_id);

-- Création automatique du profil à l'inscription
create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, display_name, idul, program)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'display_name', split_part(new.email, '@', 1)),
    new.raw_user_meta_data->>'idul',
    new.raw_user_meta_data->>'program'
  );
  return new;
end $$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Fonctions utilitaires pour les politiques RLS
create function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select is_admin from public.profiles where id = auth.uid()), false)
$$;

create function public.is_org_member(org uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.organization_members
    where organization_id = org and user_id = auth.uid()
  )
$$;

-- ---------- 2. CARTE ----------

create table public.locations (
  id              uuid primary key default gen_random_uuid(),
  organization_id uuid references public.organizations(id) on delete set null,
  name            text not null,
  description     text,
  category        text not null default 'autre',
  latitude        double precision not null,
  longitude       double precision not null,
  building        text,
  opening_hours   jsonb,
  image_url       text,
  is_active       boolean not null default true,
  created_at      timestamptz not null default now()
);
create index on public.locations (organization_id);

-- ---------- 3. SOCIAL (FEED) ----------

create table public.follows (
  user_id         uuid not null references public.profiles(id) on delete cascade,
  organization_id uuid not null references public.organizations(id) on delete cascade,
  created_at      timestamptz not null default now(),
  primary key (user_id, organization_id)
);
create index on public.follows (organization_id);

create table public.posts (
  id              uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  author_id       uuid not null default auth.uid() references public.profiles(id),
  location_id     uuid references public.locations(id) on delete set null,
  title           text not null,
  body            text,
  like_count      integer not null default 0,
  comment_count   integer not null default 0,
  is_hidden       boolean not null default false,
  created_at      timestamptz not null default now()
);
create index on public.posts (organization_id, created_at desc);
create index on public.posts (created_at desc);
create index on public.posts (location_id);

create table public.post_media (
  id       uuid primary key default gen_random_uuid(),
  post_id  uuid not null references public.posts(id) on delete cascade,
  url      text not null,
  position smallint not null default 0,
  width    integer,
  height   integer
);
create index on public.post_media (post_id, position);

create table public.post_likes (
  post_id    uuid not null references public.posts(id) on delete cascade,
  user_id    uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (post_id, user_id)
);

create table public.comments (
  id         uuid primary key default gen_random_uuid(),
  post_id    uuid not null references public.posts(id) on delete cascade,
  user_id    uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  parent_id  uuid references public.comments(id) on delete cascade,
  body       text not null check (length(body) between 1 and 2000),
  is_hidden  boolean not null default false,
  created_at timestamptz not null default now()
);
create index on public.comments (post_id, created_at);

-- Compteurs maintenus par triggers
create function public.bump_like_count() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    update posts set like_count = like_count + 1 where id = new.post_id;
  else
    update posts set like_count = greatest(like_count - 1, 0) where id = old.post_id;
  end if;
  return null;
end $$;

create trigger trg_like_count
  after insert or delete on public.post_likes
  for each row execute function public.bump_like_count();

create function public.bump_comment_count() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    update posts set comment_count = comment_count + 1 where id = new.post_id;
  else
    update posts set comment_count = greatest(comment_count - 1, 0) where id = old.post_id;
  end if;
  return null;
end $$;

create trigger trg_comment_count
  after insert or delete on public.comments
  for each row execute function public.bump_comment_count();

-- ---------- 4. CALENDRIER ----------

create table public.events (
  id              uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  location_id     uuid references public.locations(id) on delete set null,
  title           text not null,
  description     text,
  starts_at       timestamptz not null,
  ends_at         timestamptz,
  cover_url       text,
  created_at      timestamptz not null default now(),
  check (ends_at is null or ends_at >= starts_at)
);
create index on public.events (organization_id, starts_at);
create index on public.events (starts_at);

-- ---------- 5. ACADÉMIQUE ----------

create table public.terms (
  id        uuid primary key default gen_random_uuid(),
  code      text not null unique,          -- ex. 'A26'
  name      text not null,                 -- ex. 'Automne 2026'
  starts_on date not null,
  ends_on   date not null
);

create table public.courses (
  id      uuid primary key default gen_random_uuid(),
  sigle   text not null unique,            -- ex. 'IFT-1004'
  title   text not null,
  credits numeric(3,1) not null default 3
);

create table public.course_sections (
  id           uuid primary key default gen_random_uuid(),
  course_id    uuid not null references public.courses(id) on delete cascade,
  term_id      uuid not null references public.terms(id) on delete cascade,
  group_number text not null default 'A',
  nrc          text,
  instructor   text,
  unique (course_id, term_id, group_number)
);

create table public.section_meetings (
  id          uuid primary key default gen_random_uuid(),
  section_id  uuid not null references public.course_sections(id) on delete cascade,
  weekday     smallint not null check (weekday between 1 and 7),  -- 1 = lundi
  start_time  time not null,
  end_time    time not null,
  location_id uuid references public.locations(id) on delete set null,
  room        text,
  type        text not null default 'cours' check (type in ('cours','lab','tp'))
);
create index on public.section_meetings (section_id);

create table public.enrollments (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references public.profiles(id) on delete cascade,
  section_id  uuid not null references public.course_sections(id) on delete cascade,
  status      text not null default 'active' check (status in ('active','dropped','completed')),
  final_grade text,                         -- ex. 'A+', 'B'
  unique (user_id, section_id)
);
create index on public.enrollments (user_id);

create table public.assessments (
  id         uuid primary key default gen_random_uuid(),
  section_id uuid not null references public.course_sections(id) on delete cascade,
  name       text not null,
  type       text not null default 'examen',
  weight     numeric(5,2) not null,         -- en %
  due_at     timestamptz
);
create index on public.assessments (section_id);

create table public.grades (
  enrollment_id uuid not null references public.enrollments(id) on delete cascade,
  assessment_id uuid not null references public.assessments(id) on delete cascade,
  score         numeric(6,2),
  max_score     numeric(6,2) not null default 100,
  published_at  timestamptz,
  primary key (enrollment_id, assessment_id)
);

-- ---------- 6. MODÉRATION ET TRANSVERSAL ----------

create table public.reports (
  id          uuid primary key default gen_random_uuid(),
  reporter_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  target_type text not null check (target_type in ('post','comment')),
  target_id   uuid not null,
  reason      text,
  status      text not null default 'open' check (status in ('open','resolved','dismissed')),
  resolved_by uuid references public.profiles(id),
  created_at  timestamptz not null default now()
);

create table public.moderation_log (
  id          uuid primary key default gen_random_uuid(),
  admin_id    uuid not null default auth.uid() references public.profiles(id),
  action      text not null,
  target_type text not null,
  target_id   uuid not null,
  note        text,
  created_at  timestamptz not null default now()
);

create table public.push_tokens (
  user_id    uuid not null references public.profiles(id) on delete cascade,
  expo_token text not null,
  platform   text,
  created_at timestamptz not null default now(),
  primary key (user_id, expo_token)
);

-- ---------- 7. FONCTIONS / VUES POUR L'APP ----------

-- Feed personnalisé : posts des orgs suivies, pagination par curseur
create function public.get_feed(p_limit int default 20, p_before timestamptz default now())
returns table (
  id uuid, organization_id uuid, org_name text, org_avatar_url text,
  title text, body text, like_count int, comment_count int,
  created_at timestamptz, liked_by_me boolean, media jsonb
)
language sql stable security invoker as $$
  select p.id, p.organization_id, o.name, o.avatar_url,
         p.title, p.body, p.like_count, p.comment_count, p.created_at,
         exists (select 1 from post_likes l where l.post_id = p.id and l.user_id = auth.uid()),
         coalesce((select jsonb_agg(jsonb_build_object('url', m.url, 'width', m.width, 'height', m.height)
                                    order by m.position)
                   from post_media m where m.post_id = p.id), '[]'::jsonb)
  from posts p
  join organizations o on o.id = p.organization_id
  join follows f on f.organization_id = p.organization_id and f.user_id = auth.uid()
  where p.is_hidden = false and p.created_at < p_before
  order by p.created_at desc
  limit p_limit
$$;

-- Horaire de cours de l'utilisateur (récurrent : l'app l'étend sur les semaines du trimestre)
create view public.my_schedule with (security_invoker = true) as
select e.user_id, c.sigle, c.title, t.code as term_code, t.starts_on, t.ends_on,
       m.weekday, m.start_time, m.end_time, m.room, m.type, m.location_id
from enrollments e
join course_sections s on s.id = e.section_id
join courses c on c.id = s.course_id
join terms t on t.id = s.term_id
join section_meetings m on m.section_id = s.id
where e.status = 'active';

-- Événements des organisations suivies (la RLS filtre déjà au besoin)
create view public.my_followed_events with (security_invoker = true) as
select ev.*, f.user_id
from events ev
join follows f on f.organization_id = ev.organization_id;

-- ---------- 8. RLS ----------

alter table public.profiles             enable row level security;
alter table public.organizations        enable row level security;
alter table public.organization_members enable row level security;
alter table public.locations            enable row level security;
alter table public.follows              enable row level security;
alter table public.posts                enable row level security;
alter table public.post_media           enable row level security;
alter table public.post_likes           enable row level security;
alter table public.comments             enable row level security;
alter table public.events               enable row level security;
alter table public.terms                enable row level security;
alter table public.courses              enable row level security;
alter table public.course_sections      enable row level security;
alter table public.section_meetings     enable row level security;
alter table public.enrollments          enable row level security;
alter table public.assessments          enable row level security;
alter table public.grades               enable row level security;
alter table public.reports              enable row level security;
alter table public.moderation_log       enable row level security;
alter table public.push_tokens          enable row level security;

-- profiles : lisibles par tous les connectés, modifiables par soi (sauf is_admin)
create policy profiles_read on public.profiles for select to authenticated using (true);
create policy profiles_update_own on public.profiles for update to authenticated
  using (id = auth.uid())
  with check (id = auth.uid() and is_admin = (select p.is_admin from public.profiles p where p.id = auth.uid()));
create policy profiles_admin_all on public.profiles for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- organizations : lecture publique, gestion par admin ; l'org se modifie par ses membres
create policy orgs_read on public.organizations for select to authenticated using (true);
create policy orgs_read_anon on public.organizations for select to anon using (true);
create policy orgs_admin_all on public.organizations for all to authenticated
  using (public.is_admin()) with check (public.is_admin());
create policy orgs_member_update on public.organizations for update to authenticated
  using (public.is_org_member(id)) with check (public.is_org_member(id));

-- organization_members : seul l'admin attribue les pages (transfert de pouvoir simple)
create policy members_read on public.organization_members for select to authenticated using (true);
create policy members_admin_all on public.organization_members for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- locations / events : lecture publique, écriture par membre de l'org ou admin
create policy locations_read on public.locations for select to authenticated using (true);
create policy locations_write on public.locations for all to authenticated
  using (public.is_admin() or (organization_id is not null and public.is_org_member(organization_id)))
  with check (public.is_admin() or (organization_id is not null and public.is_org_member(organization_id)));

create policy events_read on public.events for select to authenticated using (true);
create policy events_write on public.events for all to authenticated
  using (public.is_admin() or public.is_org_member(organization_id))
  with check (public.is_admin() or public.is_org_member(organization_id));

-- follows : chacun gère les siens
create policy follows_own on public.follows for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- posts : visibles si non masqués (ou si membre/admin) ; écriture par membres/admin
create policy posts_read on public.posts for select to authenticated
  using (is_hidden = false or public.is_admin() or public.is_org_member(organization_id));
create policy posts_insert on public.posts for insert to authenticated
  with check (public.is_org_member(organization_id) and author_id = auth.uid());
create policy posts_update on public.posts for update to authenticated
  using (public.is_admin() or public.is_org_member(organization_id))
  with check (public.is_admin() or public.is_org_member(organization_id));
create policy posts_delete on public.posts for delete to authenticated
  using (public.is_admin() or public.is_org_member(organization_id));

-- post_media : suit le post parent
create policy media_read on public.post_media for select to authenticated using (true);
create policy media_write on public.post_media for all to authenticated
  using (exists (select 1 from public.posts p where p.id = post_id
         and (public.is_admin() or public.is_org_member(p.organization_id))))
  with check (exists (select 1 from public.posts p where p.id = post_id
         and (public.is_admin() or public.is_org_member(p.organization_id))));

-- likes : chacun les siens
create policy likes_read on public.post_likes for select to authenticated using (true);
create policy likes_insert on public.post_likes for insert to authenticated
  with check (user_id = auth.uid());
create policy likes_delete on public.post_likes for delete to authenticated
  using (user_id = auth.uid());

-- comments : lecture si non masqués ; écriture de ses propres ; l'admin modère
create policy comments_read on public.comments for select to authenticated
  using (is_hidden = false or user_id = auth.uid() or public.is_admin());
create policy comments_insert on public.comments for insert to authenticated
  with check (user_id = auth.uid());
create policy comments_update_own on public.comments for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid() and is_hidden = false);
create policy comments_delete on public.comments for delete to authenticated
  using (user_id = auth.uid() or public.is_admin());
create policy comments_admin_update on public.comments for update to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- académique : catalogue lisible, données perso privées
create policy terms_read    on public.terms            for select to authenticated using (true);
create policy courses_read  on public.courses          for select to authenticated using (true);
create policy sections_read on public.course_sections for select to authenticated using (true);
create policy meetings_read on public.section_meetings for select to authenticated using (true);

create policy enrollments_own on public.enrollments for select to authenticated
  using (user_id = auth.uid());
create policy assessments_own on public.assessments for select to authenticated
  using (exists (select 1 from public.enrollments e
                 where e.section_id = assessments.section_id and e.user_id = auth.uid()));
create policy grades_own on public.grades for select to authenticated
  using (exists (select 1 from public.enrollments e
                 where e.id = grades.enrollment_id and e.user_id = auth.uid())
         and published_at is not null and published_at <= now());

-- modération
create policy reports_insert on public.reports for insert to authenticated
  with check (reporter_id = auth.uid());
create policy reports_admin on public.reports for all to authenticated
  using (public.is_admin()) with check (public.is_admin());
create policy modlog_admin on public.moderation_log for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- push tokens : chacun les siens
create policy push_own on public.push_tokens for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- ---------- 9. STORAGE (à exécuter une fois) ----------
-- Bucket public pour les images des posts, avatars, etc.
insert into storage.buckets (id, name, public)
values ('media', 'media', true)
on conflict (id) do nothing;

create policy media_upload on storage.objects for insert to authenticated
  with check (bucket_id = 'media');
create policy media_read_public on storage.objects for select
  using (bucket_id = 'media');

-- =====================================================================
-- SEED (données fictives). Les coordonnées sont approximatives :
-- à valider sur la carte.
-- =====================================================================

insert into public.organizations (name, slug, description, category, is_verified) values
  ('AELIES',            'aelies',   'Association étudiante en sciences et génie',   'association', true),
  ('Café Fou AELIÉS',   'cafe-fou', 'Café étudiant, prix doux et ambiance relax',   'cafeteria',   true),
  ('PEPS',              'peps',     'Pavillon de l''éducation physique et des sports', 'service',   true),
  ('Bibliothèque',      'biblio',   'Espaces d''étude et ressources',               'service',     true);

insert into public.locations (organization_id, name, description, category, latitude, longitude, building, opening_hours) values
  ((select id from organizations where slug='cafe-fou'), 'Café Fou', 'Café étudiant', 'cafeteria', 46.7810, -71.2745, 'Pavillon Pouliot', '{"lun-ven":"8:00-16:00"}'),
  ((select id from organizations where slug='peps'),     'PEPS',     'Gym, piscine, terrains', 'sport', 46.7813, -71.2790, 'PEPS', '{"lun-ven":"6:30-22:00","sam-dim":"8:00-18:00"}'),
  ((select id from organizations where slug='biblio'),   'Bibliothèque Jean-Charles-Bonenfant', 'Étude et prêts', 'etude', 46.7818, -71.2747, 'Pavillon Bonenfant', '{"lun-ven":"7:30-23:00"}'),
  (null, 'Pavillon Alphonse-Desjardins', 'Pavillon principal', 'pavillon', 46.7799, -71.2745, 'Desjardins', null),
  (null, 'Pavillon Pouliot', 'Sciences et génie', 'pavillon', 46.7805, -71.2742, 'Pouliot', null);

insert into public.terms (code, name, starts_on, ends_on) values
  ('A26', 'Automne 2026', '2026-08-31', '2026-12-18');

insert into public.courses (sigle, title, credits) values
  ('IFT-1004', 'Introduction à la programmation', 3),
  ('MAT-1900', 'Mathématiques pour l''ingénieur', 3),
  ('PHY-1903', 'Physique pour l''ingénieur', 3);

insert into public.course_sections (course_id, term_id, group_number, nrc, instructor)
select c.id, (select id from terms where code='A26'), 'A', '9' || right(c.sigle, 4), 'Prof. Tremblay'
from courses c;

insert into public.section_meetings (section_id, weekday, start_time, end_time, location_id, room, type)
select s.id, m.weekday, m.st::time, m.et::time,
       (select id from locations where name = 'Pavillon Pouliot'), m.room, 'cours'
from course_sections s
join courses c on c.id = s.course_id
join (values
  ('IFT-1004', 1, '09:30', '11:20', 'PLT-1120'),
  ('IFT-1004', 3, '09:30', '11:20', 'PLT-1120'),
  ('MAT-1900', 2, '13:30', '15:20', 'POU-2300'),
  ('MAT-1900', 4, '13:30', '15:20', 'POU-2300'),
  ('PHY-1903', 2, '08:30', '10:20', 'VCH-0850'),
  ('PHY-1903', 5, '10:30', '12:20', 'VCH-0850')
) as m(sigle, weekday, st, et, room) on m.sigle = c.sigle;

insert into public.assessments (section_id, name, type, weight, due_at)
select s.id, a.name, a.type, a.weight, a.due_at::timestamptz
from course_sections s
join courses c on c.id = s.course_id
cross join (values
  ('Examen intra', 'examen', 30, '2026-10-20 13:30-04'),
  ('Travail pratique', 'travail', 20, '2026-11-10 23:59-05'),
  ('Examen final', 'examen', 50, '2026-12-14 13:30-05')
) as a(name, type, weight, due_at);

-- =====================================================================
-- SEED PAR UTILISATEUR : à lancer APRÈS avoir créé tes comptes de test
-- (Authentication > Users dans Supabase, avec user_metadata :
--  {"display_name":"Alex Test","idul":"alte1234","program":"Génie logiciel"})
-- =====================================================================

-- Tous les profils existants suivent toutes les orgs et sont inscrits aux 3 cours
-- insert into public.follows (user_id, organization_id)
--   select p.id, o.id from profiles p cross join organizations o on conflict do nothing;
-- insert into public.enrollments (user_id, section_id)
--   select p.id, s.id from profiles p cross join course_sections s on conflict do nothing;

-- Notes de l'intra publiées pour tout le monde
-- insert into public.grades (enrollment_id, assessment_id, score, max_score, published_at)
--   select e.id, a.id, 78, 100, now()
--   from enrollments e join assessments a on a.section_id = e.section_id
--   where a.name = 'Examen intra' on conflict do nothing;

-- Se donner les droits :
-- update profiles set is_admin = true where idul = 'alte1234';
-- insert into organization_members (organization_id, user_id, role)
--   select (select id from organizations where slug='aelies'), id, 'owner' from profiles where idul = 'alte1234';

`
Voici tout ce que schema.sql crée, regroupé par type.

Tables (20)

Identité

Table	Contenu / rôle
profiles	Un profil par utilisateur : nom, avatar, IDUL, programme, is_admin. Créé automatiquement à l'inscription.
organizations	Les « pages » : asso, cafétéria, lieu, service. Nom, slug, description, catégorie, avatar, couverture, badge vérifié.
organization_members	Qui gère quelle page (owner ou editor). C'est ce qui définit le rôle « gestionnaire ».

Carte

Table	Contenu / rôle
locations	Les pins : nom, description, catégorie, latitude/longitude, bâtiment, heures d'ouverture (jsonb), image. Lié à une organisation, ou non pour un simple pavillon.

Feed

Table	Contenu / rôle
follows	Les abonnements utilisateur → page. Détermine ce qui apparaît dans le feed et le calendrier.
posts	Les annonces : titre, texte, compteurs de likes et de commentaires, is_hidden pour la modération.
post_media	Les images d'un post (URL Storage, ordre, dimensions). Plusieurs par post.
post_likes	Un like par utilisateur et par post.
comments	Commentaires, avec réponses possibles (parent_id) et is_hidden.

Calendrier

Table	Contenu / rôle
events	Activités des pages : titre, description, début, fin, lieu (pin), image.

Académique

Table	Contenu / rôle
terms	Les trimestres (ex. A26) avec dates de début et de fin.
courses	Le catalogue : sigle, titre, crédits.
course_sections	Un cours offert à un trimestre : groupe, NRC, enseignant.
section_meetings	Les plages horaires hebdomadaires (jour, heures, local, type). Elles alimentent le calendrier.
enrollments	L'inscription d'un étudiant à une section, avec statut et note finale.
assessments	Les évaluations d'une section : nom, type, pondération, date.
grades	La note d'un étudiant à une évaluation, avec une date de publication.

Modération et transversal

Table	Contenu / rôle
reports	Signalements d'un post ou commentaire, avec statut.
moderation_log	Historique des actions des admins.
push_tokens	Tokens Expo pour les notifications push.
Fonctions et triggers
Nom	À quoi ça sert
handle_new_user + trigger on_auth_user_created	Crée le profile quand un compte est créé dans Supabase Auth.
is_admin()	Indique si l'utilisateur connecté est admin. Utilisée par les politiques RLS.
is_org_member(org)	Indique si l'utilisateur gère cette organisation. Utilisée par les politiques RLS.
bump_like_count + trigger	Met à jour posts.like_count à chaque like ou unlike.
bump_comment_count + trigger	Met à jour posts.comment_count à chaque ajout ou suppression de commentaire.
get_feed(p_limit, p_before)	Retourne le feed personnalisé en une requête : posts des pages suivies, images, liked_by_me, pagination par curseur.
Vues
my_schedule : les plages de cours de l'utilisateur connecté (via ses inscriptions actives).
my_followed_events : les événements des pages suivies.
Sécurité (RLS)

La RLS est activée sur toutes les tables, avec environ 40 politiques. Les grandes règles :

Données privées (enrollments, assessments, grades, push_tokens) : visibles seulement par leur propriétaire. Les notes ne sortent qu'une fois published_at passé.
Contenu public (organisations, pins, événements, catalogue de cours) : lisible par tout utilisateur connecté.
Écriture de contenu (posts, pins, événements) : réservée aux membres de la page concernée, plus les admins.
Actions personnelles (likes, abonnements, commentaires) : chacun ne touche qu'à ses propres lignes.
Admin : gère les organisations et les membres, masque ou supprime posts et commentaires, lit les signalements et le journal.
Anti-triche : un utilisateur ne peut pas se donner is_admin lui-même.
Storage
Un bucket public media pour les images (posts, avatars, couvertures), avec upload réservé aux utilisateurs connectés et lecture publique.
Données de seed (fictives)
4 organisations : AELIES, Café Fou, PEPS, Bibliothèque.
5 pins : Café Fou, PEPS, Bibliothèque, Pavillon Alphonse-Desjardins, Pavillon Pouliot.
1 trimestre (A26) et 3 cours (IFT-1004, MAT-1900, PHY-1903), chacun avec sa section, ses plages horaires et 3 évaluations (intra, TP, final).
Les blocs commentés à la fin (abonnements, inscriptions, notes, droits admin et gestionnaire) sont à lancer après la création de tes comptes de test.
`