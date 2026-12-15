-- Dexup — back office (#/admin).
-- À exécuter une fois dans Supabase : SQL Editor → New query → coller → Run.
--
-- Aucune clé secrète dans l'app : les données de tous les comptes ne sont lisibles que par des
-- fonctions qui vérifient côté serveur que l'appelant figure dans dexup_admins.
-- Pour ajouter un admin : insert into dexup_admins (user_id) values ('<id du compte>');

create table if not exists dexup_admins (
  user_id uuid primary key references auth.users on delete cascade
);
alter table dexup_admins enable row level security;  -- aucune policy : illisible hors des fonctions ci-dessous

insert into dexup_admins (user_id) values ('ae2876c1-c9d5-4181-9391-2a5aa588daff')  -- @paul
on conflict do nothing;

-- Vrai si le compte connecté est admin (sert aussi à afficher le lien dans l'app).
create or replace function is_dexup_admin() returns boolean
language sql security definer set search_path = public as $$
  select exists (select 1 from dexup_admins where user_id = auth.uid());
$$;

create or replace function _dexup_require_admin() returns void
language plpgsql security definer set search_path = public as $$
begin
  if not is_dexup_admin() then raise exception 'forbidden' using errcode = '42501'; end if;
end $$;

-- ⚠️ pokecollect_data.user_id est du texte (pas un uuid) : toute comparaison passe par ::text.
-- Nombre de cartes possédées d'un compte (clé owned_cards = un objet {carte: 1 | {gradation}}).
drop function if exists _dexup_owned_count(uuid);
create or replace function _dexup_owned_count(uid text) returns int
language plpgsql security definer set search_path = public as $$
declare v text; n int;
begin
  select value into v from pokecollect_data where user_id = uid and key = 'owned_cards';
  if v is null or left(ltrim(v), 1) <> '{' then return 0; end if;
  select count(*) into n from jsonb_object_keys(v::jsonb);
  return n;
exception when others then return 0;
end $$;

-- Chiffres globaux et inscriptions des 30 derniers jours.
create or replace function admin_overview() returns jsonb
language plpgsql security definer set search_path = public, auth as $$
declare out jsonb;
begin
  perform _dexup_require_admin();
  select jsonb_build_object(
    'users',        (select count(*) from auth.users),
    'confirmed',    (select count(*) from auth.users where email_confirmed_at is not null),
    'profiles',     (select count(*) from pokecollect_profiles),
    'public',       (select count(*) from pokecollect_profiles where is_public),
    'new_7d',       (select count(*) from auth.users where created_at > now() - interval '7 days'),
    'new_30d',      (select count(*) from auth.users where created_at > now() - interval '30 days'),
    'active_7d',    (select count(distinct user_id) from pokecollect_data
                      where updated_at > (extract(epoch from now() - interval '7 days') * 1000)::bigint),
    'active_30d',   (select count(distinct user_id) from pokecollect_data
                      where updated_at > (extract(epoch from now() - interval '30 days') * 1000)::bigint),
    'follows',      (select count(*) from pokecollect_follows),
    'cards',        (select coalesce(sum(_dexup_owned_count(user_id)), 0) from
                      (select distinct user_id from pokecollect_data where key = 'owned_cards') t),
    'signups',      (select coalesce(jsonb_agg(jsonb_build_object('day', d::date, 'n', n) order by d), '[]')
                      from (select g as d, (select count(*) from auth.users u where u.created_at::date = g::date) as n
                            from generate_series(current_date::timestamp - interval '29 days', current_date::timestamp, interval '1 day') g) s)
  ) into out;
  return out;
end $$;

-- Liste paginée des comptes ; `q` cherche dans l'email, le pseudo et le nom affiché.
create or replace function admin_users(q text default '', lim int default 50, off int default 0, sort text default 'created')
returns jsonb language plpgsql security definer set search_path = public, auth as $$
declare out jsonb; pattern text := '%' || lower(coalesce(q, '')) || '%';
begin
  perform _dexup_require_admin();
  with base as (
    select u.id, u.email, u.created_at, u.last_sign_in_at, (u.email_confirmed_at is not null) as confirmed,
           p.username, p.display_name, p.is_public,
           (select max(updated_at) from pokecollect_data d where d.user_id = u.id::text) as data_at,
           _dexup_owned_count(u.id::text) as cards
    from auth.users u left join pokecollect_profiles p on p.user_id = u.id
    where lower(coalesce(u.email, '')) like pattern or lower(coalesce(p.username, '')) like pattern
       or lower(coalesce(p.display_name, '')) like pattern
  ), page as (
    select * from base
    order by case when sort = 'cards' then cards end desc nulls last,
             case when sort = 'activity' then data_at end desc nulls last,
             created_at desc
    limit least(greatest(lim, 1), 200) offset greatest(off, 0)
  )
  select jsonb_build_object('total', (select count(*) from base), 'rows', coalesce(jsonb_agg(to_jsonb(page)), '[]'))
  into out from page;
  return out;
end $$;

-- Fiche d'un compte : infos de connexion, profil (sans les images), contenu synchronisé.
create or replace function admin_user_detail(uid uuid) returns jsonb
language plpgsql security definer set search_path = public, auth as $$
declare out jsonb;
begin
  perform _dexup_require_admin();
  select jsonb_build_object(
    'account', (select jsonb_build_object('id', u.id, 'email', u.email, 'created_at', u.created_at,
                  'last_sign_in_at', u.last_sign_in_at, 'confirmed', u.email_confirmed_at is not null,
                  'provider', u.raw_app_meta_data->>'provider') from auth.users u where u.id = uid),
    'profile', (select to_jsonb(p) - 'avatar' - 'banner' - 'collection' || jsonb_build_object('has_avatar', p.avatar is not null)
                from pokecollect_profiles p where p.user_id = uid),
    'cards',     _dexup_owned_count(uid::text),
    'followers', (select count(*) from pokecollect_follows where followee = uid),
    'following', (select count(*) from pokecollect_follows where follower = uid),
    'data', (select coalesce(jsonb_agg(jsonb_build_object('key', key, 'bytes', length(value), 'updated_at', updated_at) order by key), '[]')
             from pokecollect_data where user_id = uid::text)
  ) into out;
  return out;
end $$;

-- Modération : masquer / rendre public le profil d'un compte.
create or replace function admin_set_public(uid uuid, pub boolean) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform _dexup_require_admin();
  update pokecollect_profiles set is_public = pub where user_id = uid;
end $$;

-- Modération : supprimer un compte et tout ce qui s'y rattache (irréversible). Pas un admin.
create or replace function admin_delete_user(uid uuid) returns void
language plpgsql security definer set search_path = public, auth as $$
begin
  perform _dexup_require_admin();
  if exists (select 1 from dexup_admins where user_id = uid) then raise exception 'cannot delete an admin'; end if;
  delete from pokecollect_data where user_id = uid::text;
  delete from pokecollect_follows where follower = uid or followee = uid;
  delete from pokecollect_profiles where user_id = uid;
  delete from auth.users where id = uid;
end $$;

revoke all on function is_dexup_admin(), admin_overview(), admin_users(text, int, int, text), admin_user_detail(uuid),
  admin_set_public(uuid, boolean), admin_delete_user(uuid), _dexup_require_admin(), _dexup_owned_count(text) from public, anon;
grant execute on function is_dexup_admin(), admin_overview(), admin_users(text, int, int, text), admin_user_detail(uuid),
  admin_set_public(uuid, boolean), admin_delete_user(uuid) to authenticated;
