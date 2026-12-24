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
