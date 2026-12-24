import type { Exercise } from '../data/exercises'
import { applyMode, modeOf } from '../logic/modes'
import type { SetLike } from '../logic/training'
import { DEFAULT_SETTINGS, alive, db, getMeta, patch, put, remove, setMeta, uid } from './db'
import type { Rest, Session, SportData, TemplateExercise, WorkoutExercise, WorkoutSet } from './types'

export const activeSession = async () => alive(await db.sessions.where('status').equals('active').toArray()).sort((a, b) => b.started_at.localeCompare(a.started_at))[0]
const emptySet = (we: string, position: number, type: WorkoutSet['type'] = 'work') => ({ id: uid(), workout_exercise_id: we, position, type, weight_kg: null, reps: null, rir: null, seconds: null, meters: null, done: false, done_at: null })

/** Predpis dnešného tréningu: šablóna upravená podľa režimu a nábehu objemu. Šablóna sama sa nemení. */
export const prescriptionOf = async (template_id: string) => { const s = (await db.user_settings.get('me')) ?? DEFAULT_SETTINGS; return applyMode(alive(await db.template_exercises.where('template_id').equals(template_id).toArray()).sort((a, b) => a.position - b.position), modeOf(s), s.volume_pct) }
/** Spustí tréning. Predpis sa skopíruje, neskoršia úprava šablóny ho nezmení. items = skrátená verzia z prípravy. */
export const startSession = async (template_id: string | null, items?: TemplateExercise[]) => {
  const running = await activeSession(); if (running) return running.id
  const tpl = template_id ? await db.templates.get(template_id) : undefined, id = uid(), gym_id = (await db.user_settings.get('me'))?.gym_id ?? null, list = items ?? (tpl ? await prescriptionOf(tpl.id) : [])
  await db.transaction('rw', db.sessions, db.workout_exercises, db.workout_sets, async () => {
    await put('sessions', { id, template_id: tpl?.id ?? null, sport: 'strength', title: tpl?.name ?? 'Vlastný tréning', status: 'active', started_at: new Date().toISOString(), ended_at: null, note: '', gym_id, data: {} })
    for (const [position, x] of list.entries()) await insertExercise(id, { ...pick(x), position, variant: await lastVariant(x.exercise_id, gym_id) })
  })
  return id
}
/** Naposledy použitý stroj tohto cviku v tej istej posilňovni */
const lastVariant = async (exercise_id: string, gym_id: string | null) => { const a = (await db.workout_exercises.where('exercise_id').equals(exercise_id).toArray()).filter(x => !x.deleted), s = await db.sessions.bulkGet(a.map(x => x.session_id)); return a.map((x, i) => ({ x, s: s[i] })).filter(y => y.s?.status === 'done' && !y.s.deleted && (y.s.gym_id ?? null) === gym_id).sort((p, q) => q.s!.started_at.localeCompare(p.s!.started_at))[0]?.x.variant ?? '' }
type Prescription = Pick<WorkoutExercise, 'exercise_id' | 'position' | 'sets' | 'rep_min' | 'rep_max' | 'target_rir' | 'rest_s' | 'superset' | 'note'>
const pick = ({ exercise_id, position, sets, rep_min, rep_max, target_rir, rest_s, superset, note }: Prescription): Prescription => ({ exercise_id, position, sets, rep_min, rep_max, target_rir, rest_s, superset, note })
const insertExercise = async (session_id: string, p: Prescription & { variant?: string }) => { const id = uid(); await put('workout_exercises', { id, session_id, variant: '', ...p }); await put('workout_sets', Array.from({ length: p.sets }, (_, i) => emptySet(id, i))); return id }
export const newPrescription = (ex: Exercise, position: number, rest_s: number): Prescription => ({ exercise_id: ex.id, position, sets: 3, rep_min: ex.measure === 'wd' ? 20 : 8, rep_max: ex.measure === 'wd' ? 40 : 12, target_rir: ex.measure === 'wr' || ex.measure === 'bw' || ex.measure === 'as' ? 2 : null, rest_s, superset: false, note: '' })

export const itemsOf = async (session_id: string) => alive(await db.workout_exercises.where('session_id').equals(session_id).toArray()).sort((a, b) => a.position - b.position)
export const setsOf = async (we: string) => alive(await db.workout_sets.where('workout_exercise_id').equals(we).toArray()).sort((a, b) => a.position - b.position)

export const addExercise = async (session_id: string, ex: Exercise) => { const a = await itemsOf(session_id), gym = (await db.sessions.get(session_id))?.gym_id ?? null, rest = (await db.user_settings.get('me'))?.rest_s ?? 120; return insertExercise(session_id, { ...newPrescription(ex, (a.at(-1)?.position ?? -1) + 1, rest), variant: await lastVariant(ex.id, gym) }) }
/** Pred prvú sériu vloží rozcvičku s vyplnenou váhou. Staré neodškrtnuté rozcvičky nahradí. */
export const setWarmups = async (we: string, w: { weight_kg: number; reps: number }[]) => { const all = await setsOf(we), old = all.filter(x => x.type === 'warmup' && !x.done), keep = all.filter(x => !old.includes(x)), kept = keep.filter(x => x.type === 'warmup').length; await remove('workout_sets', old.map(x => x.id)); for (const [i, x] of keep.entries()) { const p = i < kept ? i : i + w.length; if (x.position !== p) await patch('workout_sets', x.id, { position: p }) } await put('workout_sets', w.map((y, i) => ({ ...emptySet(we, kept + i, 'warmup'), ...y }))) }
/** Výmena, keď je stroj obsadený. Hotové série ostanú pri pôvodnom cviku, zvyšné prejdú na nový. */
export const swapExercise = async (we: WorkoutExercise, ex: Exercise) => {
  const s = await setsOf(we.id), open = s.filter(x => !x.done), done = s.length - open.length, left = Math.max(1, open.filter(x => x.type !== 'warmup').length)
  if (!done) { await remove('workout_sets', s.map(x => x.id)); await patch('workout_exercises', we.id, { exercise_id: ex.id }); await put('workout_sets', Array.from({ length: left }, (_, i) => emptySet(we.id, i))); return }
  await remove('workout_sets', open.map(x => x.id)); for (const x of (await itemsOf(we.session_id)).filter(x => x.position > we.position)) await patch('workout_exercises', x.id, { position: x.position + 1 })
  const { exercise_id: _, position, sets: __, ...p } = pick(we); await insertExercise(we.session_id, { ...p, exercise_id: ex.id, position: position + 1, sets: left })
}
export const removeExercise = async (we: WorkoutExercise) => { const s = await setsOf(we.id); await remove('workout_sets', s.map(x => x.id)); await remove('workout_exercises', we.id) }
export const moveItem = async (table: 'workout_exercises' | 'template_exercises' | 'plan_days', a: { id: string; position: number }[], i: number, d: -1 | 1) => { const j = i + d; if (j < 0 || j >= a.length) return; const o = a.slice(); [o[i], o[j]] = [o[j], o[i]]; for (const [k, x] of o.entries()) if (x.position !== k) await patch(table, x.id, { position: k }) }
export const addSet = async (we: string, type: WorkoutSet['type'] = 'work') => { const s = await setsOf(we); if (type === 'warmup') { const n = s.filter(x => x.type === 'warmup').length; for (const x of s.slice(n)) await patch('workout_sets', x.id, { position: x.position + 1 }); await put('workout_sets', emptySet(we, s[n]?.position ?? 0, 'warmup')) } else await put('workout_sets', emptySet(we, (s.at(-1)?.position ?? -1) + 1, type)) }

/** Predchádzajúce tréningy cviku, od najnovšieho. before = iba staršie, variant = iba tento stroj. */
export const historyOf = async (exercise_id: string, before?: string, variant?: string) => {
  const we = alive(await db.workout_exercises.where('exercise_id').equals(exercise_id).toArray()).filter(x => variant === undefined || (x.variant ?? '') === variant), out: { session: Session; sets: WorkoutSet[] }[] = []
  for (const x of we) { const session = await db.sessions.get(x.session_id); if (!session || session.deleted || session.status !== 'done' || (before && session.started_at >= before)) continue; const sets = (await setsOf(x.id)).filter(s => s.done); if (sets.length) { const same = out.find(o => o.session.id === session.id); if (same) same.sets.push(...sets); else out.push({ session, sets }) } }
  return out.sort((a, b) => b.session.started_at.localeCompare(a.session.started_at))
}

export const getRest = () => getMeta<Rest>('rest')
/** Pauza sa ukladá ako čas konca, nie ako odpočítavanie. Preto sedí aj po zamknutí telefónu alebo reštarte. */
export const startRest = (we_id: string, seconds: number) => setMeta('rest', seconds > 0 ? { ends_at: Date.now() + seconds * 1000, total: seconds, we_id } satisfies Rest : undefined)
export const shiftRest = async (d: number) => { const r = await getRest(); if (r) await setMeta('rest', { ...r, ends_at: Math.max(Date.now(), r.ends_at) + d * 1000, total: Math.max(1, r.total + d), rang: false }) }
export const stopRest = () => setMeta('rest', undefined)

/** Dokončí tréning: nevyplnené série zahodí, prázdne cviky tiež. */
export const finishSession = async (id: string) => {
  const items = await itemsOf(id); let done = 0
  for (const x of items) { const s = await setsOf(x.id), open = s.filter(y => !y.done); done += s.length - open.length; await remove('workout_sets', open.map(y => y.id)); if (open.length === s.length) await remove('workout_exercises', x.id) }
  await stopRest(); if (!done) { await remove('sessions', id); return false }
  await patch('sessions', id, { status: 'done', ended_at: new Date().toISOString() }); return true
}
/** Rýchly zápis iného športu bez cvikov, napríklad CrossFit alebo schody. */
export const logSport = (sport: Session['sport'], title: string, minutes: number, end: Date, note: string, data: SportData = {}, id: string = uid()) => put('sessions', { id, template_id: null, sport, title, status: 'done', started_at: new Date(+end - minutes * 60_000).toISOString(), ended_at: end.toISOString(), note, gym_id: null, data })
export const discardSession = async (id: string) => { for (const x of await itemsOf(id)) await removeExercise(x); await remove('sessions', id); await stopRest() }
export type { SetLike }
