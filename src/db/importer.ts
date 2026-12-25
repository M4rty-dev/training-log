import type { Exercise } from '../data/exercises'
import { EXTRA, fromFit, fromGpx, fromTcx, garminCsv, readCsv, strengthCsv, type ImpSession, type NewActivity } from '../logic/import'
import { autoLink, known } from './activities'
import { db, put, uid } from './db'
import type { Activity } from './types'

export interface FileImport { files: number; activities: NewActivity[]; sessions: ImpSession[]; app?: string; dupes: number; missing: string[]; bad: string[]; errors: string[] }
/** Prečíta súbory a povie, čo v nich je. Do databázy ešte nič nezapíše. */
export const readFiles = async (files: File[], all: Exercise[]): Promise<FileImport> => {
  const r: FileImport = { files: files.length, activities: [], sessions: [], dupes: 0, missing: [], bad: [], errors: [] }
  for (const f of files) try {
    if (f.size > 30e6) throw new Error('súbor je väčší než 30 MB'); const ext = f.name.toLowerCase().split('.').pop()
    if (ext === 'fit') r.activities.push(...fromFit(await f.arrayBuffer(), f.name)); else if (ext === 'tcx') r.activities.push(...fromTcx(await f.text(), f.name)); else if (ext === 'gpx') r.activities.push(...fromGpx(await f.text(), f.name))
    else if (ext === 'csv') { const rows = readCsv(await f.text()), s = strengthCsv(rows, all); if (s) { r.sessions.push(...s.sessions); r.bad.push(...s.bad); r.app = s.app } else { const a = garminCsv(rows); if (!a.length) throw new Error('tabuľka nemá stĺpce z Garminu, Hevy ani Strong'); r.activities.push(...a) } }
    else throw new Error(ext === 'zip' ? 'ZIP najprv rozbaľ' : 'typ súboru appka nepozná')
  } catch (e) { r.errors.push(`${f.name}: ${(e as Error).message}`) }
  const seen = new Set<string>(), uniq = <T extends { id: string }>(a: T[]) => a.filter(x => !seen.has(x.id) && !!seen.add(x.id)), have = await known(r.activities as Activity[]), a = uniq(r.activities).filter(x => !have.has(x.id)), old = new Set((await db.sessions.bulkGet(r.sessions.map(s => s.id))).filter(Boolean).map(s => s!.id)), s = uniq(r.sessions).filter(x => !old.has(x.id))
  r.dupes = r.activities.length + r.sessions.length - a.length - s.length; r.activities = a; r.sessions = s; r.missing = [...new Set(s.flatMap(x => x.items.filter(i => !i.exercise_id).map(i => i.name)))]; return r
}
/** Neznáme cviky vytvorí ako vlastné. Bežným doplní svaly z EXTRA, ostatným ich treba doplniť ručne. */
export const applyFiles = async (r: FileImport) => {
  await put('activities', r.activities.map(a => ({ ...a }))); const own = new Map((await db.exercises.toArray()).filter(e => !e.deleted).map(e => [e.name.toLowerCase(), e.id]))
  for (const n of r.missing) if (!own.has(n.slice(0, 80).toLowerCase())) { const id = uid(), known = EXTRA[n.toLowerCase().trim()], sets = r.sessions.flatMap(s => s.items.filter(i => i.name === n).flatMap(i => i.sets)), measure = sets.some(s => s.reps) ? sets.some(s => s.weight_kg) ? 'wr' : 'bw' : sets.some(s => s.meters) ? 'dt' : 't'; await put('exercises', { id, name: n.slice(0, 80), equipment: known?.equipment ?? 'other', category: 'custom', measure, sides: known?.sides ?? 1, increment_kg: 2.5, technique: '', mistakes: '', alternatives: '' }); if (known) await put('exercise_muscles', [...known.primary.map(m => [m, 'primary']), ...known.secondary.map(m => [m, 'secondary'])].map(([m, role]) => ({ id: `${id}:${m}`, exercise_id: id, muscle_id: m, role }))); own.set(n.slice(0, 80).toLowerCase(), id) }
  const S: Record<string, unknown>[] = [], W: Record<string, unknown>[] = [], X: Record<string, unknown>[] = []
  for (const s of r.sessions) { S.push({ id: s.id, template_id: null, sport: 'strength', title: s.title, status: 'done', started_at: s.started_at, ended_at: s.ended_at, note: s.open ? `${s.note} V ${r.app} ostal tréning zapnutý, preto dĺžka chýba.`.trim().slice(0, 2000) : s.note, gym_id: null, data: {} }); s.items.forEach((i, p) => { const w = `${s.id}:${p}`, reps = i.sets.map(x => x.reps ?? 0).filter(Boolean); W.push({ id: w, session_id: s.id, exercise_id: i.exercise_id ?? own.get(i.name.slice(0, 80).toLowerCase())!, variant: '', position: p, sets: Math.min(50, i.sets.length), rep_min: reps.length ? Math.min(...reps) : 1, rep_max: Math.max(1, ...reps), target_rir: null, rest_s: 120, superset: !!i.superset && s.items[p + 1]?.superset === i.superset, note: i.note }); i.sets.forEach((x, k) => X.push({ id: `${w}:${k}`, workout_exercise_id: w, position: k, ...x, done: true, done_at: null })) }) }
  if (S.length) { await put('sessions', S); await put('workout_exercises', W); await put('workout_sets', X) } await autoLink(); return r.activities.length + r.sessions.length
}
