import type { Exercise } from '../data/exercises'
import type { Checkin, Experiment, Measurement } from '../db/types'
import type { Full } from '../ui/hooks'
import { between, points } from './analysis'
import { addDays } from './dates'

export interface Side { weeks: number; sessions: number; sets: number; rir: number | null; energy: number | null; soreness: number | null; weight: number | null; growth: Map<string, number> }
const avg = (a: (number | null | undefined)[]) => { const x = a.filter((v): v is number => v !== null && v !== undefined); return x.length ? x.reduce((p, q) => p + q, 0) / x.length : null }
/** Dve po sebe idúce obdobia. Zmena je sklon priamky cez všetky tréningy cviku, v % za týždeň, aby jeden dobrý deň nerozhodol. */
export const sides = (e: Experiment, hist: Full[], get: (id: string) => Exercise, checks: Checkin[], body: Measurement[]): [Side, Side] => {
  const ids = e.exercises.split(',').filter(Boolean), one = (a: string, b: string, last: boolean): Side => { const from = new Date(a + 'T00:00'), to = addDays(new Date(b + 'T00:00'), last ? 1 : 0), h = between(hist, from, to).filter(f => f.items.some(i => ids.includes(i.we.exercise_id))), g = new Map<string, number>(); for (const id of ids) { const p = points(id, h, get), s = slope(p.map(x => [(Date.parse(x.at) - +from) / 6048e5, x.index])); if (s !== null) g.set(id, s) } const weeks = Math.max(1, (+to - +from) / 6048e5), c = checks.filter(x => x.id >= a && (last ? x.id <= b : x.id < b)), sets = h.flatMap(f => f.items.filter(i => ids.includes(i.we.exercise_id)).flatMap(i => i.sets.filter(s => s.done && s.type !== 'warmup'))); return { weeks, sessions: h.length, sets: sets.length / weeks, rir: avg(sets.map(s => s.rir)), energy: avg(c.map(x => x.energy)), soreness: avg(c.map(x => x.soreness)), weight: avg(body.filter(m => m.kind === 'weight' && m.measured_on >= a && (last ? m.measured_on <= b : m.measured_on < b)).map(m => m.value)), growth: g } }
  return [one(e.start_on, e.split_on, false), one(e.split_on, e.end_on, true)]
}
export const slope = (p: [number, number][]) => { if (p.length < 3 || p.at(-1)![0] - p[0][0] < 1) return null; const n = p.length, mx = p.reduce((a, x) => a + x[0], 0) / n, my = p.reduce((a, x) => a + x[1], 0) / n, d = p.reduce((a, x) => a + (x[0] - mx) ** 2, 0); return d && my ? p.reduce((a, x) => a + (x[0] - mx) * (x[1] - my), 0) / d / my * 100 : null }
