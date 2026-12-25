import type { Exercise } from '../data/exercises'
import type { Full } from '../ui/hooks'
import { addDays, isoDay, weekStart } from './dates'
import { bestOf, isWork, recordOver, tonnage, type Best, type SetLike } from './training'

export const seconds = (f: Full) => f.session.ended_at ? Math.max(0, (Date.parse(f.session.ended_at) - Date.parse(f.session.started_at)) / 1000) : 0
export const totals = (a: Full[], get: (id: string) => Exercise) => ({ count: a.length, seconds: a.reduce((x, f) => x + seconds(f), 0), sets: a.reduce((x, f) => x + f.items.reduce((y, i) => y + i.sets.filter(isWork).length, 0), 0), volume: a.reduce((x, f) => x + f.items.reduce((y, i) => y + tonnage(i.sets, get(i.we.exercise_id)), 0), 0) })
/** Tréningy jedného týždňa. Rozhoduje miestny deň, v ktorom tréning začal. */
export const inWeek = (a: Full[], day: Date) => { const s = +weekStart(day), e = +addDays(weekStart(day), 7); return a.filter(f => { const t = Date.parse(f.session.started_at); return t >= s && t < e }) }
export const onDay = (a: Full[], d: Date) => a.filter(f => isoDay(new Date(f.session.started_at)) === isoDay(d))
export interface Rec { exercise_id: string; what: string; set: SetLike; at: string; session_id: string }
/** Rekordy sa neukladajú, ale počítajú z histórie. Po oprave starého tréningu preto vždy sedia. */
export const records = (hist: Full[], get: (id: string) => Exercise) => {
  /* najlepšie hodnoty sa priebežne dopĺňajú, aby sa celá história neprechádzala pri každej sérii */
  const past = new Map<string, Best>(), out: Rec[] = []
  for (const f of [...hist].reverse()) for (const i of f.items) { const id = i.we.exercise_id, known = past.get(id), b = known ?? bestOf([]); let best: Rec | null = null; for (const s of i.sets) { const what = known ? recordOver(s, b, get(id).measure) : null; if (what) best = { exercise_id: id, what, set: s, at: f.session.started_at, session_id: f.session.id }; bestOf([s], b) } if (best) out.push(best); if (i.sets.some(isWork)) past.set(id, b) }
  return out.reverse()
}
