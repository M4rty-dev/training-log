-- Vygenerované. Spúšťa sa raz, na prázdnom projekte. Keď niečo zlyhá, nevykoná sa nič.
begin;
-- 0001_init.sql
-- 0001: základ (účty rieši Supabase Auth v schéme auth)
-- Každý riadok patrí jednému používateľovi. Primárny kľúč je (user_id, id):
--   * id vytvára appka, preto opakované odoslanie toho istého riadku nič nezdvojí,
--   * cudzie kľúče obsahujú aj user_id, takže sa nedá odkázať na cudzí tréning.
-- Mazanie je "mäkké" (deleted = true), aby sa o ňom dozvedeli aj ostatné zariadenia.

create table public.muscle_groups (
  id   text primary key,
  name text not null,
  side text not null check (side in ('front', 'back')),
  sort smallint not null
);

-- Vstavané cviky majú user_id null, vlastné majú majiteľa.
create table public.exercises (
  id           text primary key check (char_length(id) between 1 and 64),
  user_id      uuid references auth.users on delete cascade,
  name         text not null check (char_length(name) between 1 and 80),
  equipment    text not null check (equipment in ('barbell','dumbbell','cable','machine','bodyweight','kettlebell','cardio','other')),
  category     text not null check (char_length(category) <= 30),
  measure      text not null check (measure in ('wr','bw','as','t','dt','wd')),
  sides        smallint not null default 1 check (sides in (1, 2)),
  increment_kg numeric(5,2) not null default 2.5 check (increment_kg between 0 and 50),
  technique    text not null default '' check (char_length(technique) <= 1000),
  mistakes     text not null default '' check (char_length(mistakes) <= 1000),
  alternatives text not null default '' check (char_length(alternatives) <= 500),
  updated_at   timestamptz not null default now(),
  synced_at    timestamptz not null default clock_timestamp(),
  deleted      boolean not null default false
);
create index exercises_sync on public.exercises (user_id, synced_at);

create table public.exercise_muscles (
  id          text primary key check (char_length(id) <= 80),
  user_id     uuid references auth.users on delete cascade,
  exercise_id text not null references public.exercises on delete cascade,
  muscle_id   text not null references public.muscle_groups,
  role        text not null check (role in ('primary', 'secondary')),
  updated_at  timestamptz not null default now(),
  synced_at   timestamptz not null default clock_timestamp(),
  deleted     boolean not null default false,
  unique (exercise_id, muscle_id)
);
create index exercise_muscles_sync on public.exercise_muscles (user_id, synced_at);

create table public.user_settings (
  user_id    uuid not null default auth.uid() references auth.users on delete cascade,
  id         text not null default 'me' check (id = 'me'),
  theme      text not null default 'dark' check (theme in ('dark', 'light')),
  sound      boolean not null default true,
  wake_lock  boolean not null default true,
  rest_s     smallint not null default 120 check (rest_s between 0 and 900),
  volume_pct smallint not null default 100 check (volume_pct between 30 and 100),
  updated_at timestamptz not null default now(),
  synced_at  timestamptz not null default clock_timestamp(),
  deleted    boolean not null default false,
  primary key (user_id, id)
);

-- Vlastný krok váhy a pauza pre konkrétny cvik (id = id cviku)
create table public.exercise_prefs (
  user_id      uuid not null default auth.uid() references auth.users on delete cascade,
  id           text not null references public.exercises on delete cascade,
  increment_kg numeric(5,2) check (increment_kg between 0 and 50),
  note         text not null default '' check (char_length(note) <= 500),
  updated_at   timestamptz not null default now(),
  synced_at    timestamptz not null default clock_timestamp(),
  deleted      boolean not null default false,
  primary key (user_id, id)
);

create table public.templates (
  user_id    uuid not null default auth.uid() references auth.users on delete cascade,
  id         text not null check (char_length(id) between 1 and 64),
  name       text not null check (char_length(name) between 1 and 60),
  note       text not null default '' check (char_length(note) <= 1000),
  sort       smallint not null default 0,
  updated_at timestamptz not null default now(),
  synced_at  timestamptz not null default clock_timestamp(),
  deleted    boolean not null default false,
  primary key (user_id, id)
);

create table public.template_exercises (
  user_id     uuid not null default auth.uid() references auth.users on delete cascade,
  id          text not null check (char_length(id) between 1 and 64),
  template_id text not null,
  exercise_id text not null references public.exercises,
  position    smallint not null,
  sets        smallint not null check (sets between 1 and 20),
  rep_min     smallint not null check (rep_min between 1 and 1000),
  rep_max     smallint not null check (rep_max between 1 and 1000),
  target_rir  numeric(3,1) check (target_rir between 0 and 10),
  rest_s      smallint not null check (rest_s between 0 and 900),
  superset    boolean not null default false, -- pokračuje bez pauzy do nasledujúceho cviku
  note        text not null default '' check (char_length(note) <= 500),
  updated_at  timestamptz not null default now(),
  synced_at   timestamptz not null default clock_timestamp(),
  deleted     boolean not null default false,
  primary key (user_id, id),
  foreign key (user_id, template_id) references public.templates (user_id, id) on delete cascade,
  check (rep_min <= rep_max)
);
create index template_exercises_parent on public.template_exercises (user_id, template_id, position);

-- Týždenný plán: čo je v ktorý deň (0 = pondelok). Šablóna je len pri silových tréningoch.
create table public.plan_days (
  user_id     uuid not null default auth.uid() references auth.users on delete cascade,
  id          text not null check (char_length(id) between 1 and 64),
  weekday     smallint not null check (weekday between 0 and 6),
  position    smallint not null default 0,
  sport       text not null check (sport in ('strength','crossfit','stairs','swim','run','bike','walk','rest','other')),
  title       text not null check (char_length(title) between 1 and 60),
  template_id text,
  optional    boolean not null default false,
  updated_at  timestamptz not null default now(),
  synced_at   timestamptz not null default clock_timestamp(),
  deleted     boolean not null default false,
  primary key (user_id, id),
  foreign key (user_id, template_id) references public.templates (user_id, id) on delete cascade
);

create table public.sessions (
  user_id     uuid not null default auth.uid() references auth.users on delete cascade,
  id          text not null check (char_length(id) between 1 and 64),
  template_id text,
  sport       text not null default 'strength' check (sport in ('strength','crossfit','stairs','swim','run','bike','walk','other')),
  title       text not null check (char_length(title) between 1 and 60),
  status      text not null check (status in ('active', 'done')),
  started_at  timestamptz not null,
  ended_at    timestamptz,
  note        text not null default '' check (char_length(note) <= 2000),
  updated_at  timestamptz not null default now(),
  synced_at   timestamptz not null default clock_timestamp(),
  deleted     boolean not null default false,
  primary key (user_id, id),
  foreign key (user_id, template_id) references public.templates (user_id, id) on delete cascade,
  check (ended_at is null or ended_at >= started_at),
  check (status = 'active' or ended_at is not null)
);
create index sessions_started on public.sessions (user_id, started_at desc);

-- Predpis (série, rozsah, RIR, pauza) sa sem kopíruje pri štarte tréningu.
-- Neskoršia úprava šablóny preto starý tréning nezmení.
create table public.workout_exercises (
  user_id     uuid not null default auth.uid() references auth.users on delete cascade,
  id          text not null check (char_length(id) between 1 and 64),
  session_id  text not null,
  exercise_id text not null references public.exercises,
  position    smallint not null,
  sets        smallint not null check (sets between 0 and 50),
  rep_min     smallint not null check (rep_min between 1 and 1000),
  rep_max     smallint not null check (rep_max between 1 and 1000),
  target_rir  numeric(3,1) check (target_rir between 0 and 10),
  rest_s      smallint not null check (rest_s between 0 and 900),
  superset    boolean not null default false,
  note        text not null default '' check (char_length(note) <= 500),
  updated_at  timestamptz not null default now(),
  synced_at   timestamptz not null default clock_timestamp(),
  deleted     boolean not null default false,
  primary key (user_id, id),
  foreign key (user_id, session_id) references public.sessions (user_id, id) on delete cascade
);
create index workout_exercises_parent on public.workout_exercises (user_id, session_id, position);
create index workout_exercises_ex on public.workout_exercises (user_id, exercise_id);

create table public.workout_sets (
  user_id             uuid not null default auth.uid() references auth.users on delete cascade,
  id                  text not null check (char_length(id) between 1 and 64),
  workout_exercise_id text not null,
  position            smallint not null,
  type                text not null default 'work' check (type in ('warmup','work','drop','failure','backoff')),
  weight_kg           numeric(6,2) check (weight_kg between 0 and 1000),
  reps                smallint check (reps between 0 and 1000),
  rir                 numeric(3,1) check (rir between 0 and 10),
  seconds             integer check (seconds between 0 and 86400),
  meters              integer check (meters between 0 and 1000000),
  done                boolean not null default false,
  done_at             timestamptz,
  updated_at          timestamptz not null default now(),
  synced_at           timestamptz not null default clock_timestamp(),
  deleted             boolean not null default false,
  primary key (user_id, id),
  foreign key (user_id, workout_exercise_id) references public.workout_exercises (user_id, id) on delete cascade
);
create index workout_sets_parent on public.workout_sets (user_id, workout_exercise_id, position);

create table public.body_measurements (
  user_id     uuid not null default auth.uid() references auth.users on delete cascade,
  id          text not null check (char_length(id) between 1 and 64),
  kind        text not null check (kind in ('weight','height','chest','shoulders','biceps','waist','forearm')),
  value       numeric(6,2) not null check (value > 0 and value < 500),
  measured_on date not null,
  updated_at  timestamptz not null default now(),
  synced_at   timestamptz not null default clock_timestamp(),
  deleted     boolean not null default false,
  primary key (user_id, id)
);
create index body_measurements_day on public.body_measurements (user_id, kind, measured_on desc);

-- Pri každom zápise: staršia verzia nikdy neprepíše novšiu a server si poznačí čas prijatia.
create function public.keep_newest() returns trigger
language plpgsql set search_path = '' as $$
begin
  -- hodiny telefónu môžu byť popredu; čas z budúcnosti by zablokoval ďalšie úpravy
  if new.updated_at > now() + interval '5 minutes' then new.updated_at := now(); end if;
  if tg_op = 'UPDATE' and new.updated_at < old.updated_at then return null; end if;
  new.synced_at := clock_timestamp();
  return new;
end $$;

-- Práva: vlastné riadky číta a zapisuje iba majiteľ, bez prihlásenia nič.
do $$
declare t text;
begin
  foreach t in array array['user_settings','exercise_prefs','templates','template_exercises','plan_days','sessions','workout_exercises','workout_sets','body_measurements'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy own on public.%I for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()))', t);
    execute format('create index %I on public.%I (user_id, synced_at)', t || '_pull', t);
  end loop;
  foreach t in array array['exercises','exercise_muscles'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy read_ on public.%I for select to authenticated using (user_id is null or user_id = (select auth.uid()))', t);
    execute format('create policy add_ on public.%I for insert to authenticated with check (user_id = (select auth.uid()))', t);
    execute format('create policy edit_ on public.%I for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()))', t);
    execute format('create policy drop_ on public.%I for delete to authenticated using (user_id = (select auth.uid()))', t);
  end loop;
  -- svaly smiem priradiť iba vlastnému cviku
  drop policy add_ on public.exercise_muscles;
  create policy add_ on public.exercise_muscles for insert to authenticated with check (user_id = (select auth.uid()) and exists (select 1 from public.exercises e where e.id = exercise_id and e.user_id = (select auth.uid())));
  foreach t in array array['exercises','exercise_muscles','user_settings','exercise_prefs','templates','template_exercises','plan_days','sessions','workout_exercises','workout_sets','body_measurements'] loop
    execute format('create trigger keep_newest before insert or update on public.%I for each row execute function public.keep_newest()', t);
    execute format('revoke all on public.%I from anon', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
  end loop;
end $$;
alter table public.muscle_groups enable row level security;
create policy read_ on public.muscle_groups for select to authenticated using (true);
revoke all on public.muscle_groups from anon;
revoke insert, update, delete, truncate on public.muscle_groups from authenticated;
grant select on public.muscle_groups to authenticated;

-- Vymaže všetky moje dáta (účet ostáva). Beží s právami volajúceho, takže platí RLS.
create function public.delete_my_data() returns void
language sql security invoker set search_path = '' as $$
  delete from public.sessions where user_id = (select auth.uid());
  delete from public.plan_days where user_id = (select auth.uid());
  delete from public.templates where user_id = (select auth.uid());
  delete from public.exercise_prefs where user_id = (select auth.uid());
  delete from public.exercises where user_id = (select auth.uid());
  delete from public.body_measurements where user_id = (select auth.uid());
  delete from public.user_settings where user_id = (select auth.uid());
$$;
revoke all on function public.delete_my_data() from public, anon;
grant execute on function public.delete_my_data() to authenticated;

-- 0002_hybrid.sql
-- Rozšírenie 2.0: režimy, ciele objemu, posilňovne, regenerácia, ciele, súťaže, testy, experimenty.

alter table public.user_settings
  add column mode         text not null default 'hybrid' check (mode in ('hybrid','hypertrophy','strength','competition','recovery','deload')),
  add column mode_until   date,
  add column indirect_pct smallint not null default 50 check (indirect_pct between 0 and 100),
  add column gym_id       text,
  add column protein_g    smallint not null default 150 check (protein_g between 0 and 400), -- orientačný cieľ zo zadania
  add column focus        text not null default '' check (char_length(focus) <= 120);

-- Údaje závislé od športu (poschodia, výstroj, vzdialenosť, WOD, tep). Každý šport má iné, preto jeden JSON stĺpec.
alter table public.sessions
  add column gym_id text,
  add column data   jsonb not null default '{}' check (jsonb_typeof(data) = 'object' and pg_column_size(data) < 16000);

-- Konkrétny stroj. Rovnaké závažie na dvoch strojoch nie je rovnaký odpor, preto má každý vlastnú históriu.
alter table public.workout_exercises add column variant text not null default '' check (char_length(variant) <= 60);

alter table public.body_measurements drop constraint body_measurements_kind_check;
alter table public.body_measurements add constraint body_measurements_kind_check check (kind in ('weight','height','chest','shoulders','biceps','waist','forearm','thigh','calf','hips','neck'));

create table public.muscle_targets (
  id       text not null references public.muscle_groups,
  min_sets smallint not null check (min_sets between 0 and 40),
  max_sets smallint not null check (max_sets between 0 and 60),
  check (min_sets <= max_sets)
);
create table public.gyms (
  id        text not null check (char_length(id) between 1 and 64),
  name      text not null check (char_length(name) between 1 and 60),
  equipment text not null default '' check (char_length(equipment) <= 300), -- čo tam nie je, oddelené čiarkou
  bar_kg    numeric(5,2) not null default 20 check (bar_kg between 0 and 60),
  plates    text not null default '' check (char_length(plates) <= 300),    -- napr. 20x4,10x2
  note      text not null default '' check (char_length(note) <= 1000)
);
-- id = deň, takže na jeden deň je vždy jeden záznam aj z dvoch zariadení
create table public.checkins (
  id       text not null check (id ~ '^\d{4}-\d{2}-\d{2}$'),
  sleep_h  numeric(3,1) check (sleep_h between 0 and 24),
  sleep_q  smallint check (sleep_q between 1 and 5),
  energy   smallint check (energy between 1 and 5),
  soreness smallint check (soreness between 1 and 5),
  stress   smallint check (stress between 1 and 5),
  motivation smallint check (motivation between 1 and 5),
  resting_hr smallint check (resting_hr between 25 and 150),
  hrv      smallint check (hrv between 1 and 300),
  pain     text not null default '' check (char_length(pain) <= 200),
  note     text not null default '' check (char_length(note) <= 1000)
);
create table public.nutrition (
  id        text not null check (id ~ '^\d{4}-\d{2}-\d{2}$'),
  protein_g smallint check (protein_g between 0 and 1000),
  water_ml  smallint check (water_ml between 0 and 20000),
  kcal      smallint check (kcal between 0 and 20000)
);
create table public.goals (
  id          text not null check (char_length(id) between 1 and 64),
  kind        text not null check (kind in ('weight','reps','test','body','plan','custom')),
  title       text not null check (char_length(title) between 1 and 80),
  ref_id      text not null default '' check (char_length(ref_id) <= 64), -- cvik, test alebo druh merania
  start_value numeric(10,2),
  target      numeric(10,2),
  due_on      date,
  done_on     date,
  note        text not null default '' check (char_length(note) <= 1000)
);
create table public.events (
  id         text not null check (char_length(id) between 1 and 64),
  title      text not null check (char_length(title) between 1 and 80),
  held_on    date not null,
  place      text not null default '' check (char_length(place) <= 120),
  discipline text not null check (discipline in ('stairs','tfa','crossfit','swim','run','aos','other')),
  floors     smallint check (floors between 1 and 300),
  previous_s integer check (previous_s between 1 and 86400),
  goal_s     integer check (goal_s between 1 and 86400),
  result_s   integer check (result_s between 1 and 86400),
  taper_days smallint not null default 0 check (taper_days between 0 and 21),
  note       text not null default '' check (char_length(note) <= 2000)
);
create table public.tests (
  id       text not null check (char_length(id) between 1 and 64),
  name     text not null check (char_length(name) between 1 and 80),
  category text not null check (category in ('strength','endurance','aerobic','power','stairs','swim','aos')),
  unit     text not null check (unit in ('kg','reps','s','m','cm')),
  better   text not null check (better in ('higher','lower')),
  target   numeric(10,2),
  note     text not null default '' check (char_length(note) <= 1000),
  sort     smallint not null default 0
);
create table public.test_results (
  id          text not null check (char_length(id) between 1 and 64),
  test_id     text not null,
  value       numeric(10,2) not null check (value >= 0),
  measured_on date not null,
  note        text not null default '' check (char_length(note) <= 1000)
);
create table public.experiments (
  id         text not null check (char_length(id) between 1 and 64),
  title      text not null check (char_length(title) between 1 and 80),
  hypothesis text not null default '' check (char_length(hypothesis) <= 1000),
  a_name     text not null default 'A' check (char_length(a_name) <= 60),
  b_name     text not null default 'B' check (char_length(b_name) <= 60),
  start_on   date not null,
  split_on   date not null,
  end_on     date not null,
  exercises  text not null default '' check (char_length(exercises) <= 1000),
  note       text not null default '' check (char_length(note) <= 2000),
  check (start_on < split_on and split_on <= end_on)
);

do $$
declare t text;
begin
  foreach t in array array['muscle_targets','gyms','checkins','nutrition','goals','events','tests','test_results','experiments'] loop
    execute format('alter table public.%I
      add column user_id uuid not null default auth.uid() references auth.users on delete cascade,
      add column updated_at timestamptz not null default now(),
      add column synced_at timestamptz not null default clock_timestamp(),
      add column deleted boolean not null default false,
      add primary key (user_id, id)', t);
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy own on public.%I for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()))', t);
    execute format('create index %I on public.%I (user_id, synced_at)', t || '_pull', t);
    execute format('create trigger keep_newest before insert or update on public.%I for each row execute function public.keep_newest()', t);
    execute format('revoke all on public.%I from anon', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
  end loop;
end $$;
alter table public.test_results add foreign key (user_id, test_id) references public.tests (user_id, id) on delete cascade;
create index test_results_parent on public.test_results (user_id, test_id, measured_on);

create or replace function public.delete_my_data() returns void
language plpgsql security invoker set search_path = '' as $$
declare t text;
begin
  foreach t in array array['sessions','plan_days','templates','exercise_prefs','exercises','body_measurements','user_settings','muscle_targets','gyms','checkins','nutrition','goals','events','test_results','tests','experiments'] loop
    execute format('delete from public.%I where user_id = (select auth.uid())', t);
  end loop;
end $$;

-- 0003_garmin_photos.sql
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

-- 0004_private.sql
-- Appka je iba pre jedného človeka. Aj keby registrácia ostala zapnutá, druhý účet databáza odmietne.
-- Ak raz budeš chcieť ďalší účet: drop trigger one_user on auth.users;
create function private.one_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from auth.users) then raise exception 'Táto appka je súkromná.'; end if;
  return new;
end $$;
revoke all on function private.one_user() from public, anon, authenticated;
create trigger one_user before insert on auth.users for each row execute function private.one_user();

-- Vygenerované skriptom scripts/seed-sql.mjs, neupravuj ručne. Dá sa spustiť opakovane.
insert into public.muscle_groups (id, name, side, sort) values ('cu','Horné prsia','front',0),('ch','Prsia','front',1),('df','Predné ramená','front',2),('ds','Bočné ramená','front',3),('dr','Zadné ramená','back',4),('bi','Biceps','front',5),('br','Brachialis','front',6),('tr','Triceps','back',7),('fo','Predlaktia','front',8),('tu','Horné trapézy','back',9),('tm','Stredné a spodné trapézy','back',10),('la','Latissimus','back',11),('mb','Stred chrbta','back',12),('lb','Spodný chrbát','back',13),('ab','Brucho','front',14),('qu','Kvadricepsy','front',15),('ha','Hamstringy','back',16),('gl','Sedacie svaly','back',17),('ca','Lýtka','back',18)
on conflict (id) do update set name = excluded.name, side = excluded.side, sort = excluded.sort;
create temporary table s as select string_to_array(l, '|') f from string_to_table($t$incline-db-press|Incline Dumbbell Press|dumbbell|push|wr|2|2|cu|df,tr
flat-db-press|Dumbbell Bench Press|dumbbell|push|wr|2|2|ch|df,tr
bench-press|Bench Press|barbell|push|wr|1|2.5|ch|df,tr
incline-bb-press|Incline Barbell Press|barbell|push|wr|1|2.5|cu|df,tr
decline-press|Decline Bench Press|barbell|push|wr|1|2.5|ch|tr,df
machine-chest-press|Machine Chest Press|machine|push|wr|1|2.5|ch|df,tr
incline-machine-press|Incline Machine Press|machine|push|wr|1|2.5|cu|df,tr
smith-incline-press|Smith Machine Incline Press|machine|push|wr|1|2.5|cu|df,tr
pec-deck|Pec Deck|machine|push|wr|1|2.5|ch|df
cable-fly|Cable Fly|cable|push|wr|2|1.25|ch|df
low-cable-fly|Low to High Cable Fly|cable|push|wr|2|1.25|cu|df
db-fly|Dumbbell Fly|dumbbell|push|wr|2|1|ch|df
push-up|Push-up|bodyweight|push|bw|1|2.5|ch|tr,df,ab
ring-push-up|Ring Push-up|bodyweight|push|bw|1|2.5|ch|tr,df,ab
dip|Dip|bodyweight|push|bw|1|2.5|ch|tr,df
assisted-dip|Assisted Dip Machine|machine|push|as|1|5|ch|tr,df
ohp|Overhead Press|barbell|push|wr|1|2.5|df|ds,tr,tu
push-press|Push Press|barbell|weightlifting|wr|1|2.5|df|tr,ds,qu,gl
seated-db-press|Seated Dumbbell Shoulder Press|dumbbell|push|wr|2|2|df|ds,tr
machine-shoulder-press|Machine Shoulder Press|machine|push|wr|1|2.5|df|ds,tr
arnold-press|Arnold Press|dumbbell|push|wr|2|2|df|ds,tr
cable-lateral-raise|Cable Lateral Raise|cable|push|wr|2|1.25|ds|tu
db-lateral-raise|Dumbbell Lateral Raise|dumbbell|push|wr|2|1|ds|tu
machine-lateral-raise|Machine Lateral Raise|machine|push|wr|1|2.5|ds|tu
front-raise|Front Raise|dumbbell|push|wr|2|1|df|ds
plate-front-raise|Plate Front Raise|other|push|wr|1|2.5|df|ds
reverse-pec-deck|Reverse Pec Deck|machine|pull|wr|1|2.5|dr|mb,tm
rear-delt-fly|Bent-over Rear Delt Fly|dumbbell|pull|wr|2|1|dr|mb,tm
cable-rear-fly|Cable Rear Delt Fly|cable|pull|wr|2|1.25|dr|mb
face-pull|Face Pull|cable|pull|wr|1|1.25|dr|mb,tm
band-pull-apart|Band Pull-apart|other|pull|bw|1|0|dr|mb
lat-pulldown|Lat Pulldown|cable|pull|wr|1|2.5|la|bi,br,mb,dr
neutral-pulldown|Neutral Grip Lat Pulldown|cable|pull|wr|1|2.5|la|bi,br,mb
single-arm-pulldown|Single Arm Lat Pulldown|cable|pull|wr|2|1.25|la|bi,br,mb
straight-arm-pulldown|Straight Arm Pulldown|cable|pull|wr|1|1.25|la|tr,ab
db-pullover|Dumbbell Pullover|dumbbell|pull|wr|1|2|la|ch,tr
pull-up|Pull-up|bodyweight|pull|bw|1|2.5|la|bi,br,mb,fo
chin-up|Chin-up|bodyweight|pull|bw|1|2.5|la|bi,br,mb
assisted-pull-up|Assisted Pull-up Machine|machine|pull|as|1|5|la|bi,br,mb
kipping-pull-up|Kipping Pull-up|bodyweight|gymnastics|bw|1|0|la|bi,br,ab,fo
chest-to-bar|Chest-to-Bar Pull-up|bodyweight|gymnastics|bw|1|0|la|bi,br,mb,fo
bar-muscle-up|Bar Muscle-up|bodyweight|gymnastics|bw|1|0|la|ch,tr,bi,br,ab
ring-row|Ring Row|bodyweight|pull|bw|1|0|mb|la,tm,bi,br,dr
inverted-row|Inverted Row|bodyweight|pull|bw|1|2.5|mb|la,tm,bi,br,dr
chest-supported-row|Chest-Supported Row|machine|pull|wr|1|2.5|mb|la,tm,bi,br,dr
chest-supported-db-row|Chest-Supported Dumbbell Row|dumbbell|pull|wr|2|2|mb|la,tm,bi,br,dr
seated-cable-row|Seated Cable Row|cable|pull|wr|1|2.5|mb|la,tm,bi,br,dr
db-row|One Arm Dumbbell Row|dumbbell|pull|wr|2|2|la|mb,bi,br,dr
bb-row|Barbell Row|barbell|pull|wr|1|2.5|mb|la,tm,bi,br,lb,dr
pendlay-row|Pendlay Row|barbell|pull|wr|1|2.5|mb|la,tm,bi,br,lb
t-bar-row|T-Bar Row|machine|pull|wr|1|2.5|mb|la,tm,bi,br,lb
shrug|Dumbbell Shrug|dumbbell|pull|wr|2|2|tu|fo
bb-shrug|Barbell Shrug|barbell|pull|wr|1|5|tu|fo
upright-row|Upright Row|cable|pull|wr|1|2.5|ds|tu,bi
incline-db-curl|Incline Dumbbell Curl|dumbbell|arms|wr|2|1|bi|br,fo
preacher-curl|Preacher Curl|machine|arms|wr|1|1.25|bi|br,fo
hammer-curl|Hammer Curl|dumbbell|arms|wr|2|1|br,bi|fo
rope-hammer-curl|Rope Hammer Curl|cable|arms|wr|1|1.25|br,bi|fo
db-curl|Dumbbell Curl|dumbbell|arms|wr|2|1|bi|br,fo
ez-curl|EZ Bar Curl|barbell|arms|wr|1|2.5|bi|br,fo
cable-curl|Cable Curl|cable|arms|wr|1|1.25|bi|br,fo
concentration-curl|Concentration Curl|dumbbell|arms|wr|2|1|bi|br,fo
triceps-pushdown|Triceps Pushdown|cable|arms|wr|1|1.25|tr|
overhead-cable-ext|Overhead Cable Triceps Extension|cable|arms|wr|1|1.25|tr|
db-overhead-ext|Dumbbell Overhead Extension|dumbbell|arms|wr|1|2|tr|
skullcrusher|Skullcrusher|barbell|arms|wr|1|2.5|tr|
close-grip-bench|Close Grip Bench Press|barbell|push|wr|1|2.5|tr|ch,df
cable-kickback|Cable Triceps Kickback|cable|arms|wr|2|1.25|tr|
wrist-curl|Wrist Curl|dumbbell|arms|wr|2|1|fo|
reverse-wrist-curl|Reverse Wrist Curl|dumbbell|arms|wr|2|1|fo|
reverse-curl|Reverse Curl|barbell|arms|wr|1|2.5|fo,br|bi
dead-hang|Dead Hang|bodyweight|grip|t|1|0|fo|la
farmer-carry|Farmer Carry|dumbbell|carry|wd|2|2|fo|tu,ab,gl
sandbag-carry|Sandbag Carry|other|carry|wd|1|5|ab|gl,qu,tu,fo
cable-crunch|Cable Crunch|cable|core|wr|1|2.5|ab|
machine-crunch|Machine Crunch|machine|core|wr|1|2.5|ab|
hanging-leg-raise|Hanging Leg Raise|bodyweight|core|bw|1|0|ab|fo
knee-raise|Hanging Knee Raise|bodyweight|core|bw|1|0|ab|fo
toes-to-bar|Toes-to-Bar|bodyweight|gymnastics|bw|1|0|ab|la,fo
plank|Plank|bodyweight|core|t|1|0|ab|gl
side-plank|Side Plank|bodyweight|core|t|1|0|ab|gl
dead-bug|Dead Bug|bodyweight|core|bw|1|0|ab|
ghd-situp|GHD Sit-up|machine|core|bw|1|0|ab|qu
sit-up|Sit-up|bodyweight|core|bw|1|0|ab|
russian-twist|Russian Twist|bodyweight|core|bw|1|2.5|ab|
cable-woodchop|Cable Woodchop|cable|core|wr|2|1.25|ab|
pallof-press|Pallof Press|cable|core|wr|2|1.25|ab|
back-squat|Back Squat|barbell|legs|wr|1|2.5|qu|gl,ha,lb
front-squat|Front Squat|barbell|legs|wr|1|2.5|qu|gl,ab
goblet-squat|Goblet Squat|kettlebell|legs|wr|1|4|qu|gl,ab
overhead-squat|Overhead Squat|barbell|weightlifting|wr|1|2.5|qu|gl,df,ab
leg-press|Leg Press|machine|legs|wr|1|5|qu|gl,ha
hack-squat|Hack Squat|machine|legs|wr|1|5|qu|gl
leg-extension|Leg Extension|machine|legs|wr|1|2.5|qu|
bulgarian-split-squat|Bulgarian Split Squat|dumbbell|legs|wr|2|2|qu|gl,ha
lunge|Walking Lunge|dumbbell|legs|wr|2|2|qu|gl,ha
step-up|Step-up|dumbbell|legs|wr|2|2|qu|gl,ha
deadlift|Deadlift|barbell|legs|wr|1|5|gl|ha,lb,mb,fo
sumo-deadlift|Sumo Deadlift|barbell|legs|wr|1|5|gl|qu,ha,lb,fo
trap-bar-deadlift|Trap Bar Deadlift|barbell|legs|wr|1|5|gl|qu,ha,lb,fo
rdl|Romanian Deadlift|barbell|legs|wr|1|2.5|ha|gl,lb
good-morning|Good Morning|barbell|legs|wr|1|2.5|ha|gl,lb
lying-leg-curl|Lying Leg Curl|machine|legs|wr|1|2.5|ha|ca
seated-leg-curl|Seated Leg Curl|machine|legs|wr|1|2.5|ha|ca
nordic-curl|Nordic Curl|bodyweight|legs|bw|1|0|ha|gl
hip-thrust|Hip Thrust|barbell|legs|wr|1|5|gl|ha
glute-bridge|Glute Bridge|bodyweight|legs|bw|1|5|gl|ha
back-extension|Back Extension|bodyweight|legs|bw|1|2.5|lb|gl,ha
standing-calf-raise|Standing Calf Raise|machine|legs|wr|1|5|ca|
seated-calf-raise|Seated Calf Raise|machine|legs|wr|1|2.5|ca|
snatch|Snatch|barbell|weightlifting|wr|1|2.5|gl|qu,tu,df,ha,lb
power-snatch|Power Snatch|barbell|weightlifting|wr|1|2.5|gl|tu,df,qu,ha
clean|Clean|barbell|weightlifting|wr|1|2.5|gl|qu,tu,ha,lb
power-clean|Power Clean|barbell|weightlifting|wr|1|2.5|gl|tu,qu,ha,lb
clean-and-jerk|Clean and Jerk|barbell|weightlifting|wr|1|2.5|gl|qu,df,tr,tu
push-jerk|Push Jerk|barbell|weightlifting|wr|1|2.5|df|qu,tr,gl
thruster|Thruster|barbell|weightlifting|wr|1|2.5|qu|df,gl,tr
db-snatch|Dumbbell Snatch|dumbbell|weightlifting|wr|1|2.5|gl|df,tu,qu
wall-ball|Wall Ball|other|metcon|wr|1|1|qu|df,gl,tr
kb-swing|Kettlebell Swing|kettlebell|metcon|wr|1|4|gl|ha,lb,df
turkish-get-up|Turkish Get-up|kettlebell|core|wr|2|4|ab|df,gl
burpee|Burpee|bodyweight|metcon|bw|1|0|ch|qu,ab,df
box-jump|Box Jump|bodyweight|metcon|bw|1|0|qu|gl,ca
double-under|Double Under|bodyweight|metcon|bw|1|0|ca|fo
handstand-push-up|Handstand Push-up|bodyweight|gymnastics|bw|1|0|df|tr,ds,tu
rope-climb|Rope Climb|bodyweight|gymnastics|bw|1|0|la|bi,br,fo,ab
sled-push|Sled Push|other|metcon|wd|1|5|qu|gl,ca
row-erg|Row Erg|cardio|cardio|dt|1|0|mb|la,qu,ha
ski-erg|Ski Erg|cardio|cardio|dt|1|0|la|tr,ab
assault-bike|Assault Bike|cardio|cardio|dt|1|0|qu|df,ha
run|Beh|cardio|cardio|dt|1|0|qu|ha,ca,gl
stairs|Beh do schodov|cardio|cardio|dt|1|0|qu|gl,ca$t$, E'\n') l;
insert into public.exercises (id, name, equipment, category, measure, sides, increment_kg) select f[1], f[2], f[3], f[4], f[5], f[6]::smallint, f[7]::numeric from s
on conflict (id) do update set name = excluded.name, equipment = excluded.equipment, category = excluded.category, measure = excluded.measure, sides = excluded.sides, increment_kg = excluded.increment_kg where exercises.user_id is null;
delete from public.exercise_muscles where user_id is null;
insert into public.exercise_muscles (id, exercise_id, muscle_id, role) select f[1] || ':' || m, f[1], m, 'primary' from s, string_to_table(f[8], ',') m where m <> ''
union all select f[1] || ':' || m, f[1], m, 'secondary' from s, string_to_table(f[9], ',') m where m <> '';
drop table s;

commit;
