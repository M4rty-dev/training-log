import type { Exercise } from '../data/exercises'
import type { Measurement, PlanDay, WatchDay } from '../db/types'
import type { Full } from '../ui/hooks'
import { between, points } from './analysis'
import { addDays, isoDay, weekday } from './dates'
import { records, seconds, totals } from './summary'
import { isWork } from './training'

export interface Period { from: Date; to: Date } /* to = prvý deň po období */
export interface Report { days: number; count: number; seconds: number; sets: number; reps: number; volume: number; perWeek: number; rir: number | null; plan: number | null; records: number; bySport: [string, number][]; lifts: Map<string, number>; weight: number | null; waist: number | null; biceps: number | null; sleep: number | null; rhr: number | null; vo2: number | null; steps: number | null; stairs: number | null; swim: number | null }
const avg = (a: (number | null | undefined)[]) => { const x = a.filter((v): v is number => v !== null && v !== undefined); return x.length ? x.reduce((p, q) => p + q, 0) / x.length : null }
/** Všetko z jedného obdobia. Čo sa nemeralo, je null, nikdy nie nula. */
export const report = (p: Period, hist: Full[], get: (id: string) => Exercise, body: Measurement[], days: WatchDay[], plan: PlanDay[], done: (p: PlanDay, day: Full[]) => boolean, now = new Date()): Report => {
  const a = between(hist, p.from, p.to), t = totals(a, get), n = Math.max(1, Math.round((+p.to - +p.from) / 864e5)), d0 = isoDay(p.from), d1 = isoDay(p.to), sets = a.flatMap(f => f.items.flatMap(i => i.sets.filter(isWork))), sp = new Map<string, number>(); for (const f of a) sp.set(f.session.sport, (sp.get(f.session.sport) ?? 0) + 1)
  const m = (k: string) => avg(body.filter(b => b.kind === k && b.measured_on >= d0 && b.measured_on < d1).map(b => b.value)), w = days.filter(d => d.id >= d0 && d.id < d1), must = plan.filter(x => x.sport !== 'rest' && !x.optional); let due = 0, ok = 0
  const first = hist.at(-1) ? +new Date(isoDay(new Date(hist.at(-1)!.session.started_at)) + 'T00:00') : Infinity; for (let d = new Date(p.from); d < p.to && d <= now; d = addDays(d, 1)) { if (+d < first) continue; const f = a.filter(x => isoDay(new Date(x.session.started_at)) === isoDay(d)); for (const x of must.filter(y => y.weekday === weekday(d))) { if (isoDay(d) === isoDay(now) && !done(x, f)) continue; due++; if (done(x, f)) ok++ } }
  const lifts = new Map<string, number>(); for (const id of new Set(a.flatMap(f => f.items.map(i => i.we.exercise_id)))) { const q = points(id, a, get); if (q.length && ['wr', 'bw'].includes(get(id).measure)) lifts.set(id, Math.max(...q.map(x => x.index))) }
  const st = a.filter(f => f.session.sport === 'stairs' && f.session.data?.result_s && f.session.data?.floors).map(f => f.session.data.result_s! / f.session.data.floors!), sw = a.filter(f => f.session.sport === 'swim' && f.session.data?.meters).map(f => seconds(f) / f.session.data.meters! * 100)
  return { days: n, count: t.count, seconds: t.seconds, sets: t.sets, reps: sets.reduce((x, s) => x + (s.reps ?? 0), 0), volume: t.volume, perWeek: t.count / (n / 7), rir: avg(sets.map(s => s.rir)), plan: due ? ok / due : null, records: records(hist, get).filter(r => Date.parse(r.at) >= +p.from && Date.parse(r.at) < +p.to).length, bySport: [...sp].sort((x, y) => y[1] - x[1]), lifts, weight: m('weight'), waist: m('waist'), biceps: m('biceps'), sleep: avg(w.map(d => d.sleep_s === null ? null : d.sleep_s / 3600)), rhr: avg(w.map(d => d.resting_hr)), vo2: avg(w.map(d => d.vo2max)), steps: avg(w.map(d => d.steps)), stairs: st.length ? Math.min(...st) : null, swim: sw.length ? Math.min(...sw) : null }
}
/** Zmena výkonu iba v cvikoch, ktoré sú v oboch obdobiach. */
export const liftChange = (a: Report, b: Report) => [...b.lifts].filter(([id]) => a.lifts.has(id)).map(([id, v]) => ({ id, pct: (v / a.lifts.get(id)! - 1) * 100 })).sort((x, y) => y.pct - x.pct)
