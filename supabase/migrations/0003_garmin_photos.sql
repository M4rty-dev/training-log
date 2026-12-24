-- Importované aktivity (Garmin alebo súbor FIT/TCX/GPX/CSV), denné údaje z hodiniek a progresové fotky.

create table public.activities (
  user_id    uuid not null default auth.uid() references auth.users on delete cascade,
  id         text not null check (char_length(id) between 1 and 80), -- garmin:123 alebo file:odtlačok, preto sa nedá naimportovať dvakrát
  source     text not null check (source in ('garmin','fit','tcx','gpx','csv')),
  sport      text not null check (sport in ('strength','crossfit','stairs','swim','run','bike','walk','other')),
  name       text not null default '' check (char_length(name) <= 200),
  started_at timestamptz not null,
  duration_s integer not null check (duration_s between 0 and 604800),
  distance_m numeric(10,1),
  ascent_m   numeric(8,1),
  floors     numeric(6,1),
  avg_hr     smallint check (avg_hr between 20 and 260),
  max_hr     smallint check (max_hr between 20 and 260),
  hr_source  text not null default 'unknown' check (hr_source in ('optical','strap','unknown')),
  calories   integer,
  te_aerobic numeric(3,1),
  te_anaerobic numeric(3,1),
  load       numeric(7,1),
  data       jsonb not null default '{}' check (jsonb_typeof(data) = 'object' and pg_column_size(data) < 32000), -- zóny, bazén, SWOLF, priebeh tepu
  session_id text,   -- prepojený ručne zapísaný tréning; potom sa ráta iba raz
  hidden     boolean not null default false,
  updated_at timestamptz not null default now(),
  synced_at  timestamptz not null default clock_timestamp(),
  deleted    boolean not null default false,
  primary key (user_id, id)
);
create index activities_started on public.activities (user_id, started_at desc);

create table public.watch_days (
  user_id    uuid not null default auth.uid() references auth.users on delete cascade,
  id         text not null check (id ~ '^\d{4}-\d{2}-\d{2}$'),
  resting_hr smallint, sleep_s integer, deep_s integer, light_s integer, rem_s integer, awake_s integer, sleep_score smallint,
  steps integer, floors numeric(6,1), distance_m numeric(9,1), calories integer, stress smallint, hrv smallint, hrv_status text,
  bb_high smallint, bb_low smallint, vo2max numeric(4,1),
  updated_at timestamptz not null default now(),
  synced_at  timestamptz not null default clock_timestamp(),
  deleted    boolean not null default false,
  primary key (user_id, id)
);

alter table public.user_settings add column photo_weeks smallint not null default 0 check (photo_weeks between 0 and 26); -- pripomienka fotky, 0 = vypnutá
create table public.photos (
  user_id    uuid not null default auth.uid() references auth.users on delete cascade,
  id         text not null check (char_length(id) between 1 and 64),
  pose       text not null check (pose in ('front','side','back','custom','profile')),
  taken_on   date not null,
  weight_kg  numeric(5,2) check (weight_kg between 20 and 400),
  width      smallint not null check (width between 1 and 4000),
  height     smallint not null check (height between 1 and 4000),
  bytes      integer not null check (bytes between 1 and 3000000),
  note       text not null default '' check (char_length(note) <= 1000),
  uploaded   boolean not null default false,
  updated_at timestamptz not null default now(),
  synced_at  timestamptz not null default clock_timestamp(),
  deleted    boolean not null default false,
  primary key (user_id, id)
);

do $$
declare t text;
begin
  foreach t in array array['activities','watch_days','photos'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy own on public.%I for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()))', t);
    execute format('create index %I on public.%I (user_id, synced_at)', t || '_pull', t);
    execute format('create trigger keep_newest before insert or update on public.%I for each row execute function public.keep_newest()', t);
    execute format('revoke all on public.%I from anon', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
  end loop;
end $$;

-- Stav prepojenia a história synchronizácií. Appka ich iba číta, zapisuje serverová funkcia.
create table public.garmin_state (
  user_id    uuid primary key references auth.users on delete cascade,
  connected  boolean not null default false,
  days_back  smallint not null default 30 check (days_back between 1 and 365),
  last_ok    timestamptz,
  last_try   timestamptz,
  error      text,
  fails      smallint not null default 0
);
create table public.garmin_runs (
  id         bigint generated always as identity primary key,
  user_id    uuid not null references auth.users on delete cascade,
  at         timestamptz not null default now(),
  ok         boolean not null,
  activities integer not null default 0,
  days       integer not null default 0,
  message    text
);
create index garmin_runs_user on public.garmin_runs (user_id, at desc);
alter table public.garmin_state enable row level security;
alter table public.garmin_runs enable row level security;
create policy own on public.garmin_state for select to authenticated using (user_id = (select auth.uid()));
create policy own on public.garmin_runs for select to authenticated using (user_id = (select auth.uid()));
revoke all on public.garmin_state, public.garmin_runs from anon, authenticated;
grant select on public.garmin_state, public.garmin_runs to authenticated;
grant select, insert, update, delete on public.garmin_state, public.garmin_runs, public.activities, public.watch_days to service_role;

-- Garmin kľúč je zašifrovaný vo Vault. Funkcie smie volať iba server (service_role), nikdy nie appka.
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;
create table private.garmin_keys (user_id uuid primary key references auth.users on delete cascade, secret_id uuid not null);

create function public.garmin_key_set(p_user uuid, p_key text) returns void
language plpgsql security definer set search_path = '' as $$
declare s uuid;
begin
  select secret_id into s from private.garmin_keys where user_id = p_user;
  if s is null then
    s := vault.create_secret(p_key, 'garmin:' || p_user);
    insert into private.garmin_keys values (p_user, s);
  else
    perform vault.update_secret(s, p_key);
  end if;
end $$;
create function public.garmin_key_get(p_user uuid) returns text
language sql security definer set search_path = '' as $$
  select d.decrypted_secret from private.garmin_keys k join vault.decrypted_secrets d on d.id = k.secret_id where k.user_id = p_user
$$;
create function public.garmin_key_drop(p_user uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare s uuid;
begin
  delete from private.garmin_keys where user_id = p_user returning secret_id into s;
  delete from vault.secrets where id = s;
end $$;
revoke all on function public.garmin_key_set(uuid, text), public.garmin_key_get(uuid), public.garmin_key_drop(uuid) from public, anon, authenticated;
grant execute on function public.garmin_key_set(uuid, text), public.garmin_key_get(uuid), public.garmin_key_drop(uuid) to service_role;

-- Súkromný priečinok na fotky: iba JPEG do 3 MB, každý vidí iba podpriečinok so svojím id.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values ('photos', 'photos', false, 3000000, array['image/jpeg'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;
create policy photos_read on storage.objects for select to authenticated using (bucket_id = 'photos' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy photos_add on storage.objects for insert to authenticated with check (bucket_id = 'photos' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy photos_edit on storage.objects for update to authenticated using (bucket_id = 'photos' and (storage.foldername(name))[1] = (select auth.uid())::text) with check (bucket_id = 'photos' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy photos_drop on storage.objects for delete to authenticated using (bucket_id = 'photos' and (storage.foldername(name))[1] = (select auth.uid())::text);

create or replace function public.delete_my_data() returns void
language plpgsql security invoker set search_path = '' as $$
declare t text;
begin
  foreach t in array array['sessions','plan_days','templates','exercise_prefs','exercises','body_measurements','user_settings','muscle_targets','gyms','checkins','nutrition','goals','events','test_results','tests','experiments','activities','watch_days','photos'] loop
    execute format('delete from public.%I where user_id = (select auth.uid())', t);
  end loop;
end $$;

-- Spotreba miesta pre diagnostiku. Vracia iba súčty, žiadny obsah.
create function public.my_usage() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare u uuid := auth.uid(); t text; n bigint; total bigint := 0;
begin
  if u is null then raise exception 'neprihlásený'; end if;
  foreach t in array array['sessions','workout_exercises','workout_sets','plan_days','templates','template_exercises','exercise_prefs','body_measurements','activities','watch_days','photos','checkins','nutrition'] loop
    execute format('select count(*) from public.%I where user_id = $1', t) into n using u; total := total + n;
  end loop;
  return jsonb_build_object('rows', total, 'db_bytes', pg_database_size(current_database()),
    'photo_count', (select count(*) from storage.objects o where o.bucket_id = 'photos' and o.name like u::text || '/%'),
    'photo_bytes', (select coalesce(sum((o.metadata->>'size')::bigint), 0) from storage.objects o where o.bucket_id = 'photos' and o.name like u::text || '/%'));
end $$;
revoke all on function public.my_usage() from public, anon;
grant execute on function public.my_usage() to authenticated;
