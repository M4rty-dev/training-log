import Dexie, { type Table } from 'dexie'
import { seedEvents, seedPlanDays, seedTemplateExercises, seedTemplates } from '../data/plan'
import type { Activity, Photo, WatchDay, Checkin, Conflict, Event, Experiment, Goal, Nutrition, Gym, MuscleTarget, Test, TestResult, CustomExercise, ExerciseMuscle, ExercisePref, Measurement, PlanDay, Session, Settings, Template, TemplateExercise, WorkoutExercise, WorkoutSet } from './types'

/** Lokálna databáza (IndexedDB). Appka číta a zapisuje vždy sem, server je na pozadí. */
export class TrainingDB extends Dexie {
  user_settings!: Table<Settings, string>
  exercises!: Table<CustomExercise, string>
  exercise_muscles!: Table<ExerciseMuscle, string>
  exercise_prefs!: Table<ExercisePref, string>
  templates!: Table<Template, string>
  template_exercises!: Table<TemplateExercise, string>
  plan_days!: Table<PlanDay, string>
  sessions!: Table<Session, string>
  workout_exercises!: Table<WorkoutExercise, string>
  workout_sets!: Table<WorkoutSet, string>
  body_measurements!: Table<Measurement, string>
  meta!: Table<{ key: string; value: unknown }, string>
  conflicts!: Table<Conflict, string>
  activities!: Table<Activity, string>
  watch_days!: Table<WatchDay, string>
  photos!: Table<Photo, string>
  /** Samotné obrázky. Sú iba tu a v súkromnom úložisku, do zálohy v JSON sa nedávajú. */
  photo_files!: Table<{ id: string; blob: Blob }, string>
  muscle_targets!: Table<MuscleTarget, string>
  gyms!: Table<Gym, string>
  checkins!: Table<Checkin, string>
  nutrition!: Table<Nutrition, string>
  goals!: Table<Goal, string>
  events!: Table<Event, string>
  tests!: Table<Test, string>
  test_results!: Table<TestResult, string>
  experiments!: Table<Experiment, string>
  constructor(name = 'training-log') {
    super(name)
    this.version(1).stores({
      user_settings: 'id, dirty', exercises: 'id, dirty', exercise_muscles: 'id, exercise_id, dirty', exercise_prefs: 'id, dirty', templates: 'id, dirty', template_exercises: 'id, template_id, dirty',
      plan_days: 'id, dirty', sessions: 'id, status, started_at, dirty', workout_exercises: 'id, session_id, exercise_id, dirty', workout_sets: 'id, workout_exercise_id, dirty', body_measurements: 'id, dirty', meta: 'key', conflicts: 'id',
      muscle_targets: 'id, dirty', gyms: 'id, dirty', checkins: 'id, dirty', nutrition: 'id, dirty', goals: 'id, dirty', events: 'id, held_on, dirty', tests: 'id, dirty', test_results: 'id, test_id, dirty', experiments: 'id, dirty', activities: 'id, started_at, session_id, dirty', watch_days: 'id, dirty', photos: 'id, dirty', photo_files: 'id',
    })
    this.on('populate', () => seed(this))
  }
}
export const DEFAULT_SETTINGS: Settings = { id: 'me', theme: 'dark', sound: true, wake_lock: true, rest_s: 120, volume_pct: 100, mode: 'hybrid', mode_until: null, indirect_pct: 50, gym_id: null, protein_g: 150, photo_weeks: 0, focus: 'Hybridný tréning, dôraz na hornú časť tela', updated_at: '2020-01-01T00:00:00.000Z', deleted: false, dirty: 1 }
export const seed = async (d: TrainingDB) => {
  await d.user_settings.put(DEFAULT_SETTINGS); await d.templates.bulkPut(seedTemplates); await d.template_exercises.bulkPut(seedTemplateExercises); await d.plan_days.bulkPut(seedPlanDays); await d.events.bulkPut(seedEvents)
}
/** Poradie je dôležité: rodič sa posiela skôr než dieťa. */
export const SYNCED = ['user_settings', 'exercises', 'exercise_muscles', 'exercise_prefs', 'templates', 'template_exercises', 'plan_days', 'sessions', 'workout_exercises', 'workout_sets', 'body_measurements', 'muscle_targets', 'gyms', 'checkins', 'nutrition', 'goals', 'events', 'tests', 'test_results', 'experiments', 'activities', 'watch_days', 'photos'] as const
export type SyncedTable = (typeof SYNCED)[number]
export const db = new TrainingDB()

const listeners = new Set<() => void>()
export const onChange = (f: () => void) => { listeners.add(f); return () => { listeners.delete(f) } }
export const changed = () => listeners.forEach(f => f())
export const uid = () => crypto.randomUUID()
export const stamp = () => ({ updated_at: new Date().toISOString(), deleted: false, dirty: 1 as const })

type Fields = Record<string, unknown>
/** Každá zmena ide cez tieto tri funkcie: poznačia čas a to, že riadok ešte nie je na serveri. */
export const put = async (t: SyncedTable, rows: Fields | Fields[]) => { const a = [rows].flat(), old = await (db[t] as Table).bulkGet(a.map(r => r.id)); await (db[t] as Table).bulkPut(a.map((r, i) => ({ ...r, ...stamp(), ...(old[i]?.base_at ? { base_at: old[i].base_at } : {}) }))); changed() }
export const patch = async (t: SyncedTable, id: string, f: Fields) => { await (db[t] as Table).update(id, { ...f, updated_at: new Date().toISOString(), dirty: 1 }); changed() }
export const remove = async (t: SyncedTable, ids: string | string[]) => { const at = new Date().toISOString(); await db.transaction('rw', db[t], async () => { for (const id of [ids].flat()) await (db[t] as Table).update(id, { deleted: true, updated_at: at, dirty: 1 }) }); changed() }
export const alive = <T extends { deleted: boolean }>(a: T[]) => a.filter(x => !x.deleted)
export const getMeta = async <T>(key: string) => (await db.meta.get(key))?.value as T | undefined
export const setMeta = (key: string, value: unknown) => value === undefined ? db.meta.delete(key) : db.meta.put({ key, value })

/** Jednorazovo doplní súťaže 2027 do už používanej appky. Čo si upravil alebo zmazal, nechá tak. */
export const season2027 = async () => { if (await getMeta('season2027')) return; for (const e of seedEvents) { const cur = await db.events.get(e.id); if (!cur) await put('events', { ...e }); else if (!cur.deleted && cur.held_on === '2027-01-28') await patch('events', e.id, { held_on: e.held_on, place: cur.place || e.place, note: cur.note || e.note }) } await setMeta('season2027', true) }
