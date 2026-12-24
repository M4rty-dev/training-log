import fs from 'node:fs'
import { PGlite } from '@electric-sql/pglite'
import { beforeAll, beforeEach, expect, it } from 'vitest'
import { BUILTIN } from '../src/data/exercises'
import { exportAll, exportCsv, importAll } from '../src/db/backup'
import { alive, db, patch, put, type SyncedTable } from '../src/db/db'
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
  await pg.exec(`create role anon; create role authenticated; create schema auth; create table auth.users (id uuid primary key); create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$; grant usage on schema auth, public to anon, authenticated; alter default privileges in schema public grant all on tables to anon, authenticated;`)
  await pg.exec(fs.readFileSync('supabase/migrations/0001_init.sql', 'utf8')); const seed = fs.readFileSync('supabase/seed.sql', 'utf8'); await pg.exec(seed); await pg.exec(seed)
  await pg.query(`insert into auth.users values ($1), ($2)`, [A, B])
  for (const r of (await pg.query<{ table_name: string; column_name: string; data_type: string }>(`select table_name, column_name, data_type from information_schema.columns where table_schema = 'public'`)).rows) cols.set(r.table_name, [...(cols.get(r.table_name) ?? []), r.data_type === 'numeric' ? `${r.column_name}::float8 as ${r.column_name}` : r.data_type === 'date' ? `${r.column_name}::text as ${r.column_name}` : r.column_name])
}, 60_000)
beforeEach(async () => { await db.open(); await wipe(); await pg.exec('delete from public.sessions; delete from public.plan_days; delete from public.templates; delete from public.exercise_prefs; delete from public.exercises where user_id is not null; delete from public.user_settings; delete from public.body_measurements;') })

const train = async (reps: number[] = [10, 10, 10]) => { const id = await startSession('upper-a'); const [x] = await itemsOf(id); for (const [i, s] of (await setsOf(x.id)).entries()) await patch('workout_sets', s.id, { weight_kg: 24, reps: reps[i], rir: 2, done: true, done_at: new Date().toISOString() }); return { id, x } }

it('seed má všetky cviky a svaly', async () => { const r = await as(A, q => q(`select (select count(*)::int from public.exercises) e, (select count(*)::int from public.muscle_groups) m`)); expect(r[0]).toEqual({ e: BUILTIN.length, m: 19 }) })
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
