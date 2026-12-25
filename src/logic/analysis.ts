import type { Exercise } from '../data/exercises'
import { MUSCLES, type MuscleId } from '../data/muscles'
import type { Full } from '../ui/hooks'
import { addDays, weekStart } from './dates'
import { isWork, type SetLike } from './training'

type Get = (id: string) => Exercise
/**
 * Priama séria = cvik má sval ako hlavný. Nepriama = pomáha.
 * Vážený objem = priame + nepriame × podiel (predvolene 50 %). Je to dohodnutý odhad, nie meranie rastu.
 */
export interface Load { direct: number; indirect: number; weighted: number; sessions: number; rir: number | null; last: string | null; exercises: [string, number][] }
export type Loads = Record<MuscleId, Load>
export const ALL = MUSCLES.map(m => m[0])
export const UPPER: MuscleId[] = ['cu', 'ch', 'df', 'ds', 'dr', 'bi', 'br', 'tr', 'fo', 'tu', 'tm', 'la', 'mb', 'lb', 'ab']

export const between = (a: Full[], from: Date, to: Date) => a.filter(f => { const t = Date.parse(f.session.started_at); return t >= +from && t < +to })
export const loads = (hist: Full[], get: Get, factor = .5): Loads => {
  const o = Object.fromEntries(ALL.map(m => [m, { direct: 0, indirect: 0, weighted: 0, sessions: 0, rir: null, last: null, exercises: [] }])) as unknown as Loads, rir = new Map<MuscleId, number[]>(), ex = new Map<MuscleId, Map<string, number>>()
  for (const f of hist) {
    const hit = new Set<MuscleId>()
    for (const i of f.items) {
      const e = get(i.we.exercise_id), w = i.sets.filter(isWork); if (!w.length) continue
      for (const m of e.primary) { o[m].direct += w.length; hit.add(m); rir.set(m, [...(rir.get(m) ?? []), ...w.map(s => s.rir).filter((x): x is number => x !== null)]); const y = ex.get(m) ?? new Map<string, number>(); y.set(e.id, (y.get(e.id) ?? 0) + w.length); ex.set(m, y) }
      for (const m of e.secondary) { o[m].indirect += w.length; hit.add(m) }
    }
    for (const m of hit) { o[m].sessions++; if (!o[m].last || f.session.started_at > o[m].last!) o[m].last = f.session.started_at }
  }
  for (const m of ALL) { const r = rir.get(m) ?? []; o[m].weighted = o[m].direct + o[m].indirect * factor; o[m].rir = r.length ? r.reduce((a, b) => a + b, 0) / r.length : null; o[m].exercises = [...(ex.get(m) ?? [])].sort((a, b) => b[1] - a[1]).slice(0, 5) }
  return o
}
export const weekly = (hist: Full[], get: Get, now: Date, weeks: number, factor = .5) => Array.from({ length: weeks }, (_, i) => { const from = addDays(weekStart(now), -7 * (weeks - 1 - i)); return { from, loads: loads(between(hist, from, addDays(from, 7)), get, factor) } })

/** Orientačné týždenné rozsahy pre človeka, ktorý popri posilňovaní robí CrossFit. Dajú sa zmeniť. Nohy cieľ nemajú, lebo ich záťaž z CrossFitu a schodov sa v sériách nemeria. */
export const TARGETS: Record<MuscleId, [number, number]> = { cu: [3, 10], ch: [4, 10], df: [2, 8], ds: [6, 14], dr: [4, 12], bi: [6, 14], br: [3, 12], tr: [6, 14], fo: [2, 12], tu: [0, 10], tm: [3, 12], la: [6, 14], mb: [6, 14], lb: [0, 8], ab: [2, 10], qu: [0, 0], ha: [0, 0], gl: [0, 0], ca: [0, 0] }

/** Pomery tréningového zastúpenia. Nehovoria nič o tom, ako má postava vyzerať. */
export const PATTERNS: Record<string, string[]> = {
  hpull: ['chest-supported-row', 'chest-supported-db-row', 'seated-cable-row', 'db-row', 'bb-row', 'pendlay-row', 't-bar-row', 'ring-row', 'inverted-row'],
  vpull: ['lat-pulldown', 'neutral-pulldown', 'pull-up', 'chin-up', 'assisted-pull-up', 'kipping-pull-up', 'chest-to-bar', 'straight-arm-pulldown', 'rope-climb'],
  hpush: ['flat-db-press', 'bench-press', 'incline-db-press', 'incline-bb-press', 'machine-chest-press', 'incline-machine-press', 'smith-incline-press', 'push-up'],
  vpush: ['ohp', 'seated-db-press', 'machine-shoulder-press', 'handstand-push-up', 'push-press', 'push-jerk', 'dip'],
}
export interface Pair { a: string; b: string; x: number; y: number }
export const balance = (hist: Full[], get: Get): Pair[] => {
  const l = loads(hist, get), n = (k: string) => hist.reduce((a, f) => a + f.items.filter(i => PATTERNS[k].includes(i.we.exercise_id)).reduce((s, i) => s + i.sets.filter(isWork).length, 0), 0)
  const uniq = (m: MuscleId[]) => hist.reduce((a, f) => a + f.items.filter(i => get(i.we.exercise_id).primary.some(p => m.includes(p))).reduce((s, i) => s + i.sets.filter(isWork).length, 0), 0)
  return [{ a: 'Prsia', b: 'Chrbát', x: uniq(['cu', 'ch']), y: uniq(['la', 'mb']) }, { a: 'Predné ramená', b: 'Zadné ramená', x: l.df.weighted, y: l.dr.weighted }, { a: 'Biceps a brachialis', b: 'Triceps', x: uniq(['bi', 'br']), y: uniq(['tr']) }, { a: 'Príťahy vodorovné', b: 'Príťahy zvislé', x: n('hpull'), y: n('vpull') }, { a: 'Tlaky vodorovné', b: 'Tlaky zvislé', x: n('hpush'), y: n('vpush') }]
}

/** Série cviku po tréningoch, od najnovšieho. Rovnaké ako historyOf, ale z už načítanej histórie. */
export const pastOf = (hist: Full[], id: string, variant?: string) => hist.map(f => f.items.filter(i => i.we.exercise_id === id && (variant === undefined || (i.we.variant ?? '') === variant)).flatMap(i => i.sets).filter(s => s.done)).filter(s => s.length)
/** Index výkonu = váha × (1 + opakovania / 30). Slúži iba na porovnanie toho istého cviku v čase, aj pri vyšších opakovaniach. */
export const index = (s: SetLike) => (s.weight_kg ?? 0) > 0 ? s.weight_kg! * (1 + (s.reps ?? 0) / 30) : (s.reps ?? 0)
export interface Point { at: string; session_id: string; weight: number; reps: number; e1rm: number | null; index: number; volume: number; sets: number; rir: number | null; drop: number | null; rest: number | null }
/** Jeden bod na tréning, od najstaršieho. */
export const points = (id: string, hist: Full[], get: Get, variant?: string): Point[] => {
  const e = get(id), out: Point[] = []
  for (const f of [...hist].reverse()) {
    const it = f.items.filter(i => i.we.exercise_id === id && (variant === undefined || (i.we.variant ?? '') === variant)), w = it.flatMap(i => i.sets).filter(s => isWork(s) && ((s.reps ?? 0) > 0 || (s.seconds ?? 0) > 0)); if (!w.length) continue
    const top = Math.max(...w.map(s => s.weight_kg ?? 0)), at = w.filter(s => (s.weight_kg ?? 0) === top), rirs = w.map(s => s.rir).filter((x): x is number => x !== null), one = w.filter(s => s.weight_kg && s.reps && s.reps <= 12).map(s => s.reps === 1 ? s.weight_kg! : s.weight_kg! * (1 + s.reps! / 30))
    const gaps = w.slice(1).map((s, i) => (Date.parse(s.done_at ?? '') - Date.parse(w[i].done_at ?? '')) / 1000).filter(x => x > 20 && x < 1200).sort((a, b) => a - b)
    out.push({ at: f.session.started_at, session_id: f.session.id, weight: top, reps: Math.max(...at.map(s => s.reps ?? 0)), e1rm: one.length ? Math.max(...one) : null, index: Math.max(...w.map(index)), volume: w.reduce((a, s) => a + (s.weight_kg ?? 0) * (s.reps ?? 0) * e.sides, 0), sets: w.length, rir: rirs.length ? rirs.reduce((a, b) => a + b, 0) / rirs.length : null, drop: at.length > 1 && at[0].reps ? 1 - (at.at(-1)!.reps ?? 0) / at[0].reps : null, rest: gaps.length ? gaps[Math.floor(gaps.length / 2)] : null })
  }
  return out
}
