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
