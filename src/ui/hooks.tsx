import { liveQuery } from 'dexie'
import { useLiveQuery } from 'dexie-react-hooks'
import { createContext, useContext, useEffect, useMemo, useState, useSyncExternalStore, type ReactNode } from 'react'
import { BUILTIN, type Exercise } from '../data/exercises'
import type { MuscleId } from '../data/muscles'
import { syncState } from '../db/cloud'
import { DEFAULT_SETTINGS, alive, db } from '../db/db'
import type { Session, WorkoutExercise, WorkoutSet } from '../db/types'

const sub = (f: () => void) => { addEventListener('hashchange', f); return () => removeEventListener('hashchange', f) }
export const useRoute = () => useSyncExternalStore(sub, () => location.hash.replace(/^#\/?/, '')).split('/')
/** Smer prechodu. Pri potiahnutí prstom z kraja ostane prázdny, lebo iPhone má vlastný. */
let dir = ''
const TOP = ['', 'trening', 'plany', 'statistiky', 'profil']
export const takeDir = () => { const d = dir; dir = ''; return d }
export const go = (p: string) => { dir = TOP.includes(p) ? 'tab' : 'in'; location.hash = '/' + p }
export const back = (p: string) => { if (history.length > 1) history.back(); else go(p); dir = 'out' }
export const useNow = (ms = 1000) => { const [n, set] = useState(Date.now()); useEffect(() => { const f = () => set(Date.now()), t = setInterval(f, ms); document.addEventListener('visibilitychange', f); return () => { clearInterval(t); document.removeEventListener('visibilitychange', f) } }, [ms]); return n }
export const useSync = () => useSyncExternalStore(syncState.sub, syncState.get)
export const useSettings = () => useLiveQuery(() => db.user_settings.get('me')) ?? DEFAULT_SETTINGS

const Ctx = createContext<{ all: Exercise[]; get: (id: string) => Exercise }>({ all: BUILTIN, get: id => BUILTIN.find(e => e.id === id)! })
export const ExerciseProvider = ({ children }: { children: ReactNode }) => {
  const own = useLiveQuery(async () => { const m = alive(await db.exercise_muscles.toArray()); return (await db.exercises.toArray()).map(e => ({ gone: e.deleted, x: { ...e, custom: true, primary: m.filter(y => y.exercise_id === e.id && y.role === 'primary').map(y => y.muscle_id as MuscleId), secondary: m.filter(y => y.exercise_id === e.id && y.role === 'secondary').map(y => y.muscle_id as MuscleId), mistakes: e.mistakes.split(';').map(z => z.trim()).filter(Boolean), alternatives: [] } as unknown as Exercise })) })
  const v = useMemo(() => { const map = new Map([...BUILTIN, ...(own ?? []).map(o => o.x)].map(e => [e.id, e])); return { all: [...BUILTIN, ...(own ?? []).filter(o => !o.gone).map(o => o.x)].sort((a, b) => a.name.localeCompare(b.name)), get: (id: string) => map.get(id) ?? { ...BUILTIN[0], id, name: 'Neznámy cvik', primary: [], secondary: [], alternatives: [], mistakes: [], technique: '' } } }, [own])
  return <Ctx.Provider value={v}>{children}</Ctx.Provider>
}
export const useExercises = () => useContext(Ctx)

export interface Full { session: Session; items: { we: WorkoutExercise; sets: WorkoutSet[] }[] }
const loadHistory = async () => {
  const [s, w, x] = await Promise.all([db.sessions.where('status').equals('done').toArray(), db.workout_exercises.toArray(), db.workout_sets.toArray()]), by = new Map<string, WorkoutSet[]>(), bw = new Map<string, Full['items']>()
  for (const y of alive(x)) (by.get(y.workout_exercise_id) ?? by.set(y.workout_exercise_id, []).get(y.workout_exercise_id)!).push(y)
  for (const y of alive(w)) (bw.get(y.session_id) ?? bw.set(y.session_id, []).get(y.session_id)!).push({ we: y, sets: (by.get(y.id) ?? []).sort((a, b) => a.position - b.position) })
  return alive(s).sort((a, b) => b.started_at.localeCompare(a.started_at)).map((session): Full => ({ session, items: (bw.get(session.id) ?? []).sort((a, b) => a.we.position - b.we.position) }))
}
/** Jedna spoločná kópia pre všetky obrazovky. Načíta sa raz a obnoví sa, keď sa zmení databáza. */
let hist: Full[] | undefined, sub1: { unsubscribe: () => void } | null = null, idle = 0; const watch = new Set<() => void>()
/* počas tréningu históriu nikto nesleduje, preto sa pri každej sérii nečíta celá databáza */
const watchHistory = (f: () => void) => { watch.add(f); clearTimeout(idle); sub1 ??= liveQuery(loadHistory).subscribe({ next: v => { hist = v; watch.forEach(g => g()) }, error: e => { sub1 = null; console.error(e) } }); return () => { watch.delete(f); if (!watch.size) idle = window.setTimeout(() => { sub1?.unsubscribe(); sub1 = null }, 300) } }
/** To, čo už je načítané, bez čakania */
export const cachedHistory = () => hist
/** Všetky dokončené tréningy aj so sériami, od najnovšieho. */
export const useHistory = () => useSyncExternalStore(watchHistory, () => hist)
