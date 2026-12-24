import type { Exercise } from '../data/exercises'
import type { Full } from '../ui/hooks'

export interface Item { exercise_id: string; sets: number; rep_min: number; rep_max: number; target_rir: number | null; rest_s: number; superset: boolean }
type Get = (id: string) => Exercise
const work = (e: Exercise, x: Item) => (e.measure === 't' ? 45 : e.measure === 'dt' ? 300 : e.measure === 'wd' ? 40 : ((x.rep_min + x.rep_max) / 2) * 3 * (e.sides === 2 && e.equipment !== 'dumbbell' ? 2 : 1) + 5)
/** Odhad trvania v sekundách: 5 minút rozcvička, 1 minúta na prechod k cviku, potom série a pauzy. */
export const estimate = (items: Item[], get: Get) => items.length ? 300 + items.reduce((a, x) => a + 60 + x.sets * work(get(x.exercise_id), x) + (x.superset ? 0 : Math.max(0, x.sets - .5) * x.rest_s), 0) : 0
/** Keď je rovnaký tréning za sebou aspoň trikrát, presnejší než odhad je skutočný čas. */
export const usual = (template_id: string, hist: Full[]) => { const t = hist.filter(f => f.session.template_id === template_id && f.session.ended_at).slice(0, 5).map(f => (Date.parse(f.session.ended_at!) - Date.parse(f.session.started_at)) / 1000).filter(x => x > 600 && x < 14_400).sort((a, b) => a - b); return t.length >= 3 ? t[Math.floor(t.length / 2)] : null }

/** Hodnota cviku pri skracovaní: viackĺbový má prednosť, potom sval, ktorý už nič iné netrénuje, potom poradie v šablóne. */
const value = (x: Item, i: number, all: Item[], get: Get) => { const e = get(x.exercise_id), others = all.filter(y => y !== x).flatMap(y => get(y.exercise_id).primary); return (e.secondary.length >= 2 ? 4 : 0) + e.primary.filter(m => !others.includes(m)).length * 2 - i * .3 }
/** Skrátenie: najprv sa uberajú tretie série od najmenej dôležitých cvikov, až potom celé cviky. */
export const shorten = <T extends Item>(items: T[], minutes: number, get: Get): T[] => {
  let a = items.map(x => ({ ...x })); const max = minutes * 60 + 60
  while (estimate(a, get) > max && a.length) {
    const order = a.map((x, i) => ({ x, v: value(x, i, a, get) })).sort((p, q) => p.v - q.v), trim = order.find(o => o.x.sets > 2)
    if (trim) trim.x.sets--; else if (a.length > 1) a = a.filter(x => x !== order[0].x); else if (a[0].sets > 1) a[0].sets--; else break
  }
  return a.map((x, i) => ({ ...x, superset: x.superset && i < a.length - 1 }))
}
