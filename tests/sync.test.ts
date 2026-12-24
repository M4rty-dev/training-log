import fs from 'node:fs'
import { PGlite } from '@electric-sql/pglite'
import { beforeAll, beforeEach, expect, it } from 'vitest'
import { BUILTIN } from '../src/data/exercises'
import { exportAll, exportCsv, importAll } from '../src/db/backup'
import { AOS } from '../src/data/aos'
import { toActivity } from '../supabase/functions/garmin/garmin'
import { DEFAULT_SETTINGS, SYNCED, alive, db, patch, put, type SyncedTable } from '../src/db/db'
import { restoreConflict, syncOnce, wipe, type Remote } from '../src/db/sync'
import { activeSession, addSet, discardSession, finishSession, historyOf, itemsOf, setsOf, startSession, swapExercise } from '../src/db/workout'

/** Skutočný Postgres v pamäti, na ňom rovnaká migrácia ako v Supabase. */
const A = '00000000-0000-4000-8000-00000000000a', B = '00000000-0000-4000-8000-00000000000b'
let pg: PGlite
const as = async <T>(user: string | null, f: (q: (s: string, p?: unknown[]) => Promise<Record<string, unknown>[]>) => Promise<T>) => pg.transaction(async tx => { await tx.query(`select set_config('request.jwt.claim.sub', $1, true)`, [user ?? '']); await tx.exec(`set local role ${user ? 'authenticated' : 'anon'}`); return f(async (s, p) => (await tx.query(s, p)).rows as Record<string, unknown>[]) })
const cols = new Map<string, string[]>()
let pushes = 0
const remote = (user: string): Remote => ({
  user: async () => user,
  push: async (t, rows, conflict) => { pushes++; const c = Object.keys(rows[0]); await as(user, async q => { for (const r of rows) await q(`insert into public.${t} (${c.join(',')}) values (${c.map((_, i) => '$' + (i + 1)).join(',')}) on conflict (${conflict}) do update set ${c.map(x => `${x} = excluded.${x}`).join(',')}`, c.map(x => r[x])) }) },
  pull: (t, since, from, limit) => as(user, async q => JSON.parse(JSON.stringify(await q(`select ${cols.get(t)!.join(',')} from public.${t} where user_id is not null and synced_at > $1 order by synced_at, id limit $2 offset $3`, [since, limit, from])))),
})
const count = (user: string, t: SyncedTable) => as(user, async q => Number((await q(`select count(*)::int n from public.${t} where not deleted and user_id is not null`))[0].n))

beforeAll(async () => {
  pg = new PGlite()
  await pg.exec(`create role anon; create role authenticated; create schema auth; create table auth.users (id uuid primary key); create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$; grant usage on schema auth, public to anon, authenticated; create role service_role bypassrls; grant usage on schema public to service_role; create schema storage; create table storage.buckets (id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]); create table storage.objects (id uuid primary key default gen_random_uuid(), bucket_id text, name text); alter table storage.objects enable row level security; create function storage.foldername(n text) returns text[] language sql immutable as $$ select (string_to_array(n, '/'))[1:array_length(string_to_array(n, '/'), 1) - 1] $$; grant usage on schema storage to anon, authenticated; grant all on storage.objects to anon, authenticated; create schema vault; create table vault.secrets (id uuid primary key default gen_random_uuid(), secret text, name text); create view vault.decrypted_secrets as select id, secret as decrypted_secret from vault.secrets; create function vault.create_secret(s text, n text) returns uuid language sql as $$ insert into vault.secrets (secret, name) values (s, n) returning id $$; create function vault.update_secret(i uuid, s text) returns void language sql as $$ update vault.secrets set secret = s where id = i $$; alter default privileges in schema public grant all on tables to anon, authenticated;`)
  for (const f of fs.readdirSync('supabase/migrations').filter(f => f.endsWith('.sql')).sort()) await pg.exec(fs.readFileSync('supabase/migrations/' + f, 'utf8')); const seed = fs.readFileSync('supabase/seed.sql', 'utf8'); await pg.exec(seed); await pg.exec(seed)
  await pg.query('insert into auth.users values ($1)', [A]); await expect(pg.query('insert into auth.users values ($1)', [B])).rejects.toThrow('súkromná'); await pg.exec('alter table auth.users disable trigger one_user'); await pg.query('insert into auth.users values ($1)', [B])
  for (const r of (await pg.query<{ table_name: string; column_name: string; data_type: string }>(`select table_name, column_name, data_type from information_schema.columns where table_schema = 'public'`)).rows) cols.set(r.table_name, [...(cols.get(r.table_name) ?? []), r.data_type === 'numeric' ? `${r.column_name}::float8 as ${r.column_name}` : r.data_type === 'date' ? `${r.column_name}::text as ${r.column_name}` : r.column_name])
}, 60_000)
beforeEach(async () => { await db.open(); await wipe(); await pg.exec('delete from public.sessions; delete from public.plan_days; delete from public.templates; delete from public.exercise_prefs; delete from public.exercises where user_id is not null; delete from public.user_settings; delete from public.body_measurements;' + SYNCED.slice(11).reverse().map(t => `delete from public.${t};`).join('')) })

const train = async (reps: number[] = [10, 10, 10]) => { const id = await startSession('upper-a'); const [x] = await itemsOf(id); for (const [i, s] of (await setsOf(x.id)).entries()) await patch('workout_sets', s.id, { weight_kg: 24, reps: reps[i], rir: 2, done: true, done_at: new Date().toISOString() }); return { id, x } }

it('seed má všetky cviky a svaly', async () => { const r = await as(A, q => q(`select (select count(*)::int from public.exercises) e, (select count(*)::int from public.muscle_groups) m, (select count(*)::int from public.exercise_muscles) x`)); expect(r[0]).toEqual({ e: BUILTIN.length, m: 19, x: BUILTIN.reduce((a, e) => a + e.primary.length + e.secondary.length, 0) }) })
it('tréning: štart, prerušenie, dokončenie, história', async () => {
  const { id, x } = await train(); expect((await itemsOf(id)).length).toBe(8); db.close(); await db.open()
  expect((await activeSession())!.id).toBe(id); expect(await startSession('upper-b')).toBe(id)
  await finishSession(id); expect(await activeSession()).toBeUndefined(); expect((await itemsOf(id)).length).toBe(1)
  const h = await historyOf(x.exercise_id); expect(h.length).toBe(1); expect(h[0].sets.map(s => s.reps)).toEqual([10, 10, 10])
})
it('úprava šablóny nezmení starý tréning', async () => { const { id } = await train(); await finishSession(id); await patch('template_exercises', 'upper-a-1', { rep_min: 1, rep_max: 3, sets: 9 }); expect((await itemsOf(id))[0]).toMatchObject({ rep_min: 6, rep_max: 10, sets: 3 }) })
it('prázdny tréning sa neuloží', async () => { const id = await startSession(null); expect(await finishSession(id)).toBe(false); expect(alive(await db.sessions.toArray())).toEqual([]) })
it('nábeh objemu skráti série', async () => { await patch('user_settings', 'me', { volume_pct: 60 }); const id = await startSession('upper-a'); expect((await setsOf((await itemsOf(id))[0].id)).length).toBe(2); await discardSession(id) })
it('rozcvičovacia séria ide na začiatok, výmena cviku nestratí zapísané série', async () => { const { id, x } = await train(); await addSet(x.id, 'warmup'); expect((await setsOf(x.id)).map(s => s.type)).toEqual(['warmup', 'work', 'work', 'work']); await swapExercise(x, BUILTIN[1]); let all = await itemsOf(id); expect(all.length).toBe(9); expect(all.map(y => y.position)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8]); expect((await setsOf(all[0].id)).map(y => y.done)).toEqual([true, true, true]); expect(all[1].exercise_id).toBe(BUILTIN[1].id); expect((await setsOf(all[1].id)).length).toBe(1)
  await swapExercise(all[2], BUILTIN[2]); all = await itemsOf(id); expect(all.length).toBe(9); expect(all[2].exercise_id).toBe(BUILTIN[2].id); expect((await setsOf(all[2].id)).length).toBe(3) })

it('synchronizácia nič nezdvojí ani pri opakovaní', async () => {
  const { id } = await train(); await finishSession(id); await syncOnce(remote(A)); expect(await count(A, 'sessions')).toBe(1); expect(await count(A, 'workout_sets')).toBe(3); expect(await count(A, 'template_exercises')).toBe(21)
  for (const t of ['sessions', 'workout_exercises', 'workout_sets'] as const) await db.table(t).toCollection().modify({ dirty: 1 }) /* akoby sa stratila odpoveď servera */
  await syncOnce(remote(A)); expect(await count(A, 'sessions')).toBe(1); expect(await count(A, 'workout_sets')).toBe(3)
  pushes = 0; expect(await syncOnce(remote(A))).toMatchObject({ pushed: 0, pulled: 0 }); expect(pushes).toBe(0)
})
it('druhé zariadenie dostane všetko a predvolené šablóny sa nezdvoja', async () => {
  const { id } = await train(); await finishSession(id); await patch('templates', 'upper-a', { name: 'Moje A' }); await syncOnce(remote(A)); const before = alive(await db.workout_sets.toArray()).map(s => [s.weight_kg, s.reps, s.rir])
  await wipe(); await syncOnce(remote(A)); expect(alive(await db.templates.toArray()).map(t => t.name).sort()).toEqual(['Arms & Shoulders', 'Moje A', 'Upper Body B']); expect(alive(await db.workout_sets.toArray()).map(s => [s.weight_kg, s.reps, s.rir])).toEqual(before); expect((await db.sessions.get(id))!.status).toBe('done')
})
it('zmazané sa nevráti a staršia úprava neprepíše novšiu', async () => {
  const { id } = await train(); await finishSession(id); await syncOnce(remote(A)); const old = await exportAll(); await discardSession(id); await patch('templates', 'upper-a', { name: 'Nové' }); await syncOnce(remote(A)); expect(await count(A, 'sessions')).toBe(0)
  await db.templates.update('upper-a', { name: 'Staré', updated_at: '2024-01-01T00:00:00Z', dirty: 1 }); await syncOnce(remote(A)); expect((await as(A, q => q(`select name from public.templates where id = 'upper-a'`)))[0].name).toBe('Nové'); expect(old).toContain('upper-a')
})
it('cudzie dáta nevidí, nezmení ani na ne neodkáže', async () => {
  const { id } = await train(); await finishSession(id); await syncOnce(remote(A)); expect(await count(B, 'sessions')).toBe(0)
  await as(B, async q => { await q(`update public.sessions set title = 'hack'`); await q(`delete from public.sessions`) }); expect((await as(A, q => q(`select title from public.sessions`)))[0].title).toBe('Upper Body A')
  await expect(as(B, q => q(`insert into public.sessions (user_id, id, title, status, started_at) values ($1, 'x', 'x', 'active', now())`, [A]))).rejects.toThrow(/row-level security/)
  await expect(as(B, q => q(`insert into public.workout_exercises (id, session_id, exercise_id, position, sets, rep_min, rep_max, rest_s) values ('w', $1, 'dip', 0, 1, 1, 2, 60)`, [id]))).rejects.toThrow(/foreign key/)
  await expect(as(B, q => q(`update public.exercises set name = 'x' where id = 'dip' returning id`))).resolves.toEqual([])
  await expect(as(B, q => q(`insert into public.exercise_muscles (id, user_id, exercise_id, muscle_id, role) values ('z', $1, 'dip', 'ca', 'primary')`, [B]))).rejects.toThrow(/row-level security/)
})
it('bez prihlásenia sa nedá nič', async () => { for (const s of ['select * from public.sessions', 'select * from public.exercises', 'select public.delete_my_data()']) await expect(as(null, q => q(s)), s).rejects.toThrow(/permission denied/) })
it('server odmietne nezmyselné hodnoty', async () => { const { x } = await train(); const [s] = await setsOf(x.id); await patch('workout_sets', s.id, { weight_kg: -5 }); await expect(syncOnce(remote(A))).rejects.toThrow(/check constraint/) })
it('iný účet na tom istom telefóne nedostane predošlé dáta', async () => { const { id } = await train(); await finishSession(id); await syncOnce(remote(A)); await syncOnce(remote(B)); expect(alive(await db.sessions.toArray())).toEqual([]); expect(await count(B, 'sessions')).toBe(0); expect(await count(A, 'sessions')).toBe(1) })
it('vymazanie všetkých dát zmaže iba moje', async () => { const { id } = await train(); await finishSession(id); await syncOnce(remote(A)); await as(B, q => q('select public.delete_my_data()')); expect(await count(A, 'sessions')).toBe(1); await as(A, q => q('select public.delete_my_data()')); for (const t of ['sessions', 'workout_sets', 'templates', 'user_settings'] as const) expect(await count(A, t)).toBe(0) })
it('záloha a obnova', async () => { const { id } = await train(); await finishSession(id); const f = await exportAll(); await wipe(); await importAll(f); expect((await historyOf('incline-db-press')).length).toBe(1); await importAll(f); expect(alive(await db.sessions.toArray()).length).toBe(1); await expect(importAll('{"app":"x"}')).rejects.toThrow('nie je záloha'); await expect(importAll('{"app":"training-log","data":{"sessions":[{"id":1}]}}')).rejects.toThrow('poškodená') })

it('úprava na dvoch zariadeniach: platí novšia, staršia sa odloží a dá sa vrátiť', async () => {
  await syncOnce(remote(A)); await as(A, q => q(`update public.templates set name = 'Z počítača', updated_at = now() - interval '1 minute' where id = 'upper-a'`)); await patch('templates', 'upper-a', { name: 'Z telefónu' }); await syncOnce(remote(A))
  expect((await db.templates.get('upper-a'))!.name).toBe('Z telefónu'); const c = await db.conflicts.toArray(); expect(c.length).toBe(1); expect(c[0]).toMatchObject({ from: 'server', lost: { name: 'Z počítača' } })
  await restoreConflict(c[0]); await syncOnce(remote(A)); expect((await as(A, q => q(`select name from public.templates where id = 'upper-a'`)))[0].name).toBe('Z počítača'); expect(await db.conflicts.count()).toBe(0)
})
it('novšia zmena zo servera neprepíše neodoslanú potichu', async () => {
  await syncOnce(remote(A)); await patch('templates', 'upper-a', { name: 'Offline' }); await as(A, q => q(`update public.templates set name = 'Novšie', updated_at = now() + interval '1 minute' where id = 'upper-a'`)); await syncOnce(remote(A))
  expect((await db.templates.get('upper-a'))!.name).toBe('Novšie'); expect((await db.conflicts.toArray())[0]).toMatchObject({ from: 'device', lost: { name: 'Offline' } })
})
it('opakované úpravy z jedného telefónu konflikt nevyrobia', async () => { for (const n of ['a', 'b', 'c']) { await patch('templates', 'upper-a', { name: n }); await syncOnce(remote(A)) } await put('templates', { id: 'upper-a', name: 'd', note: '', sort: 0 }); await syncOnce(remote(A)); await wipe(); await syncOnce(remote(A)); expect(await db.conflicts.count()).toBe(0); expect((await db.templates.get('upper-a'))!.name).toBe('d') })
it('CSV má riadok na sériu a neprepustí vzorec', async () => { const { id } = await train(); await finishSession(id); await patch('sessions', id, { title: '=1+1' }); const c = await exportCsv(() => 'Cvik; A'); expect(c.split('\r\n').length).toBe(4); expect(c).toContain(`"'=1+1";"Cvik; A";1;work;24;10;2`) })

/** Najmenší platný riadok každej tabuľky */
const MIN: Record<SyncedTable, Record<string, unknown>> = {
  user_settings: { id: 'me' }, exercises: { id: 'x-1', name: 'X', equipment: 'other', category: 'custom', measure: 'wr' }, exercise_muscles: { id: 'x-1:ch', exercise_id: 'x-1', muscle_id: 'ch', role: 'primary' }, exercise_prefs: { id: 'bench-press' }, templates: { id: 't', name: 'T' },
  template_exercises: { id: 'te', template_id: 't', exercise_id: 'bench-press', position: 0, sets: 3, rep_min: 6, rep_max: 10, rest_s: 90 }, plan_days: { id: 'p', weekday: 0, sport: 'run', title: 'Beh' }, sessions: { id: 's', title: 'S', status: 'active', started_at: '2026-12-20T10:00:00Z' }, workout_exercises: { id: 'w', session_id: 's', exercise_id: 'bench-press', position: 0, sets: 3, rep_min: 6, rep_max: 10, rest_s: 90 }, workout_sets: { id: 'ws', workout_exercise_id: 'w', position: 0 },
  body_measurements: { id: 'b', kind: 'weight', value: 78, measured_on: '2026-12-20' }, muscle_targets: { id: 'ch', min_sets: 4, max_sets: 10 }, gyms: { id: 'g', name: 'G' }, checkins: { id: '2026-12-20' }, nutrition: { id: '2026-12-20', protein_g: 150 }, goals: { id: 'go', kind: 'custom', title: 'G' }, events: { id: 'e', title: 'E', held_on: '2027-01-28', discipline: 'stairs' }, tests: { id: 'te', name: 'T', category: 'aos', unit: 's', better: 'lower' }, test_results: { id: 'tr', test_id: 'te', value: 10, measured_on: '2026-12-20' },
  experiments: { id: 'ex', title: 'E', start_on: '2026-12-01', split_on: '2026-12-10', end_on: '2026-12-20' }, activities: { id: 'garmin:1', source: 'garmin', sport: 'run', started_at: '2026-12-20T10:00:00Z', duration_s: 60 }, watch_days: { id: '2026-12-20' }, photos: { id: 'ph', pose: 'front', taken_on: '2026-12-20', width: 10, height: 10, bytes: 10 },
}
const ins = (user: string, t: string, r: Record<string, unknown>) => as(user, q => q(`insert into public.${t} (${Object.keys(r).join(',')}) values (${Object.keys(r).map((_, i) => '$' + (i + 1)).join(',')})`, Object.values(r)))
it('práva na každej tabuľke: cudzí nečíta, nemení, nemaže ani nepodvrhne', async () => {
  for (const t of SYNCED) await ins(A, t, { ...MIN[t], user_id: A })
  for (const t of SYNCED) {
    const n = async (u: string) => (await as(u, q => q(`select 1 from public.${t} where user_id is not null`))).length; expect(await n(A), t).toBe(1); expect(await n(B), t).toBe(0)
    expect((await as(B, q => q(`update public.${t} set deleted = true where user_id is not null returning 1`))).length, t).toBe(0); expect((await as(B, q => q(`delete from public.${t} where user_id is not null returning 1`))).length, t).toBe(0)
    await expect(ins(B, t, { ...MIN[t], id: t === 'user_settings' ? 'me' : MIN[t].id, user_id: A }), t).rejects.toThrow(); await expect(as(null, q => q(`select 1 from public.${t}`)), t).rejects.toThrow('permission denied')
  }
  const no = (await pg.query<{ relname: string }>(`select relname from pg_class c join pg_namespace n on n.oid = c.relnamespace where nspname = 'public' and relkind = 'r' and not relrowsecurity`)).rows; expect(no).toEqual([])
  await as(A, q => q('select public.delete_my_data()')); for (const t of SYNCED) expect((await as(A, q => q(`select 1 from public.${t} where user_id is not null`))).length, t).toBe(0)
})
it('každý lokálny riadok má v databáze svoj stĺpec', async () => { await train(); for (const t of SYNCED) for (const r of await db.table(t).limit(3).toArray()) for (const k of Object.keys(r)) if (!['dirty', 'base_at'].includes(k)) expect(cols.get(t)!.map(c => c.split(/\W/)[0]), `${t}.${k}`).toContain(k) })
it('Garmin kľúč a stav: appka ho neprečíta ani nezmení', async () => {
  const sv = async (s: string, p: unknown[]) => pg.transaction(async tx => { await tx.exec('set local role service_role'); return (await tx.query<{ k: string }>(s, p)).rows })
  await sv('select public.garmin_key_set($1, $2)', [A, 'tajny']); await sv('select public.garmin_key_set($1, $2)', [A, 'novy']); expect((await sv('select public.garmin_key_get($1) k', [A]))[0].k).toBe('novy')
  for (const f of ['garmin_key_get($1)', "garmin_key_set($1, 'x')", 'garmin_key_drop($1)']) for (const u of [A, B, null]) await expect(as(u, q => q(`select public.${f}`, [A]))).rejects.toThrow('permission denied'); await expect(as(A, q => q('select * from private.garmin_keys'))).rejects.toThrow('permission denied')
  await expect(as(A, q => q('insert into public.garmin_state (user_id, connected) values ($1, true)', [A]))).rejects.toThrow('permission denied'); await sv('select public.garmin_key_drop($1)', [A]); expect((await pg.query('select 1 from vault.secrets')).rows.length).toBe(0)
})
it('fotky: iba vlastný priečinok', async () => {
  const add = (u: string | null, name: string, bucket = 'photos') => as(u, q => q('insert into storage.objects (bucket_id, name) values ($1, $2)', [bucket, name])); await add(A, `${A}/1.jpg`); await expect(add(B, `${A}/2.jpg`)).rejects.toThrow('row-level'); await expect(add(null, `${A}/2.jpg`)).rejects.toThrow('row-level'); await expect(add(A, `${A}/2.jpg`, 'iny')).rejects.toThrow('row-level')
  expect((await as(B, q => q('select 1 from storage.objects'))).length).toBe(0); expect((await as(B, q => q('delete from storage.objects returning 1'))).length).toBe(0); expect((await as(A, q => q('delete from storage.objects returning 1'))).length).toBe(1); expect((await pg.query('select public from storage.buckets')).rows).toEqual([{ public: false }])
})
it('všetko, čo appka zapisuje, databáza prijme a druhé zariadenie dostane rovnaké', async () => {
  const day = '2026-12-20', rows: [SyncedTable, Record<string, unknown>][] = [
    ['user_settings', { ...DEFAULT_SETTINGS, mode: 'competition', mode_until: '2027-01-28', photo_weeks: 4, gym_id: 'g', focus: 'Schody' }], ['gyms', { id: 'g', name: 'Gym', equipment: 'cable,machine', bar_kg: 20, plates: '20x4, 2.5x2', note: '' }], ['checkins', { id: day, sleep_h: 7.5, sleep_q: 4, energy: 3, soreness: 2, stress: 1, motivation: 5, resting_hr: 50, hrv: null, pain: '', note: '' }], ['nutrition', { id: day, protein_g: 120, water_ml: 1750, kcal: null }],
    ['goals', { id: 'g1', kind: 'weight', title: 'Tlak 40', ref_id: 'incline-db-press', start_value: 24, target: 40, due_on: null, done_on: null, note: '' }], ['events', { id: 'e1', title: 'Beh', held_on: '2027-05-01', place: '', discipline: 'run', floors: null, previous_s: null, goal_s: 1500, result_s: null, taper_days: 0, note: '' }], ...AOS.map(t => ['tests', { ...t }] as [SyncedTable, Record<string, unknown>]), ['test_results', { id: 'r1', test_id: 'aos-clnkovy', value: 31.4, measured_on: day, note: '' }],
    ['experiments', { id: 'x1', title: 'Série', hypothesis: '', a_name: '2', b_name: '3', start_on: '2026-10-01', split_on: '2026-11-01', end_on: '2026-12-01', exercises: 'bench-press,pec-deck', note: '' }], ['muscle_targets', { id: 'ds', min_sets: 8, max_sets: 16 }], ['body_measurements', { id: 'bm', kind: 'thigh', value: 58.5, measured_on: day }], ['photos', { id: 'p1', pose: 'front', taken_on: day, weight_kg: 78.4, width: 1200, height: 1600, bytes: 300000, note: '', uploaded: true }],
    ['sessions', { id: 'cf', template_id: null, sport: 'crossfit', title: 'Fran', status: 'done', started_at: '2026-12-20T16:00:00.000Z', ended_at: '2026-12-20T17:00:00.000Z', note: '', gym_id: null, data: { wod_type: 'fortime', time_s: 310, rx: true, muscles: ['df', 'qu'], wod: 'Thrusters\nPull-ups' } }], ['watch_days', { id: day, resting_hr: 50, sleep_s: 27000, deep_s: null, light_s: null, rem_s: null, awake_s: null, sleep_score: null, steps: 9000, floors: 12.5, distance_m: null, calories: 2900, stress: 30, hrv: null, hrv_status: null, bb_high: null, bb_low: null, vo2max: 54.3 }],
    ['activities', { ...toActivityRow(), session_id: 'cf' }], ['exercises', { id: 'own-1', name: 'Vlastný', equipment: 'other', category: 'custom', measure: 'wr', sides: 1, increment_kg: 2.5, technique: '', mistakes: '', alternatives: '' }], ['exercise_muscles', { id: 'own-1:ch', exercise_id: 'own-1', muscle_id: 'ch', role: 'primary' }], ['exercise_prefs', { id: 'own-1', increment_kg: null, note: 'sedadlo 4' }],
  ]
  for (const [t, r] of rows) await put(t, r); const { id } = await train(); await finishSession(id); await syncOnce(remote(A)); const snap = async () => Object.fromEntries(await Promise.all(SYNCED.map(async t => [t, (await db.table(t).toArray()).map(({ dirty: _, base_at: __, updated_at: ___, ...x }) => Object.fromEntries(Object.entries(x).map(([k, v]) => [k, k.endsWith('_at') && v ? new Date(v as string).toISOString() : v]))).sort((a, b) => String(a.id).localeCompare(String(b.id)))]))), before = await snap()
  expect(await db.sessions.where('dirty').equals(1).count()).toBe(0); await wipe(); await syncOnce(remote(A)); expect(await snap()).toEqual(before); expect(await db.conflicts.count()).toBe(0)
  const file = await exportAll(); await wipe(); await importAll(file); expect((await snap()).activities).toEqual(before.activities)
})
const toActivityRow = () => { const { vo2: _, ...a } = toActivity({ activityId: 5, activityName: 'CrossFit', startTimeGMT: '2026-12-20 16:02:00', duration: 3500, activityType: { typeKey: 'indoor_cardio' }, averageHR: 150, distance: null })!; return { ...a, hr_source: 'unknown', hidden: false } }
