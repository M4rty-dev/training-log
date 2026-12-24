import type { Exercise } from '../data/exercises'
import { MUSCLE_NAME, type MuscleId } from '../data/muscles'
import type { TemplateExercise } from '../db/types'
import type { Full } from '../ui/hooks'
import { points, type Loads, type Point } from './analysis'
import { clock } from './dates'
import { num, plural } from './format'

export type Change = { kind: 'template'; id: string; set: Partial<Pick<TemplateExercise, 'sets' | 'rest_s' | 'rep_min' | 'rep_max' | 'target_rir'>> } | { kind: 'mode'; mode: 'deload' | 'recovery'; days: number } | { kind: 'swap'; id: string; exercise_id: string }
export interface Tip { id: string; exercise_id?: string; title: string; why: string; label?: string; change?: Change }
const DAY = 864e5, max = (a: Point[]) => Math.max(...a.map(p => p.index)), avg = (a: number[]) => a.reduce((x, y) => x + y, 0) / a.length
const show = (a: Point[]) => a.map(p => p.weight ? `${num(p.weight)}×${p.reps}` : String(p.reps)).join(', ')

/** Stagnácia: aspoň 5 tréningov cviku za 3 týždne a posledné tri nie sú ani o pol percenta lepšie než tie pred nimi. */
export const stalled = (p: Point[]) => { const a = p.slice(-6); return a.length >= 5 && Date.parse(a.at(-1)!.at) - Date.parse(a[0].at) >= 21 * DAY && max(a.slice(-3)) <= max(a.slice(0, -3)) * 1.005 }
/** Pokles: posledné dva tréningy aspoň o 5 % pod najlepším z troch pred nimi. */
export const falling = (p: Point[]) => p.length >= 5 && max(p.slice(-2)) < max(p.slice(-5, -2)) * .95
/** Veľký prepad medzi sériami v posledných dvoch tréningoch */
export const dropping = (p: Point[]) => { const a = p.slice(-2); return a.length === 2 && a.every(x => x.drop !== null && x.drop >= .3) }

interface Ctx { hist: Full[]; get: (id: string) => Exercise; week: Loads; targets: Record<MuscleId, [number, number]>; now: Date }
export const exerciseTips = (t: TemplateExercise, c: Ctx): Tip[] => {
  const e = c.get(t.exercise_id); if (!['wr', 'bw'].includes(e.measure)) return []
  const p = points(e.id, c.hist, c.get), out: Tip[] = [], n = p.slice(-6); if (p.length < 2 || +c.now - Date.parse(p.at(-1)!.at) > 28 * DAY) return []
  const down = falling(p), stop = !down && stalled(p), drop = dropping(p), rirs = p.slice(-3).map(x => x.rir).filter((x): x is number => x !== null), rest = p.slice(-2).map(x => x.rest).filter((x): x is number => x !== null)
  if (drop && t.rest_s < 300) { const to = Math.min(300, t.rest_s + 30), short = rest.length && avg(rest) - 40 < t.rest_s * .75; out.push({ id: `rest:${t.id}:${t.rest_s}`, exercise_id: e.id, title: `${e.name}: dlhšia pauza`, why: `V posledných dvoch tréningoch ti opakovania medzi prvou a poslednou sériou klesli o ${num(p.at(-2)!.drop! * 100, 0)} a ${num(p.at(-1)!.drop! * 100, 0)} %.${short ? ` Medzi sériami ubehlo priemerne ${clock(avg(rest))} aj so sériou, teda si pauzu asi skracoval.` : ''}`, label: `Zmeniť pauzu na ${clock(to)}`, change: { kind: 'template', id: t.id, set: { rest_s: to } } }) }
  if (down) out.push({ id: `down:${t.id}:${p.at(-1)!.session_id}`, exercise_id: e.id, title: `${e.name}: výkon klesá`, why: `Posledné tréningy ${show(p.slice(-5))}. Posledné dva sú aspoň o 5 % slabšie než najlepší z predchádzajúcich troch. Môže to byť únava z CrossFitu, spánok alebo bolesť.`, ...(t.sets > 1 ? { label: `Ubrať na ${plural(t.sets - 1, 'sériu', 'série', 'sérií')}`, change: { kind: 'template', id: t.id, set: { sets: t.sets - 1 } } as Change } : {}) })
  if (stop) {
    const why = `Za posledných ${plural(n.length, 'tréning', 'tréningy', 'tréningov')}: ${show(n)}. Najlepší výkon sa neposunul.`, id = `stop:${t.id}:${p.at(-1)!.session_id}`, m = e.primary[0], have = c.week[m].weighted, [lo, hi] = c.targets[m]
    if (rirs.length >= 2 && t.target_rir !== null && avg(rirs) > t.target_rir + .75) out.push({ id, exercise_id: e.id, title: `${e.name}: priveľká rezerva`, why: `${why} Priemerné RIR ${num(avg(rirs), 1)}, cieľ je ${num(t.target_rir)}. Skús ísť bližšie k cieľu, kým sa drží technika.` })
    else if (hi > 0 && have > hi && t.sets > 2) out.push({ id, exercise_id: e.id, title: `${e.name}: skús menej sérií`, why: `${why} ${MUSCLE_NAME[m]} má za 7 dní ${num(have)} vážených sérií, tvoj cieľ je najviac ${hi}.`, label: `Ubrať na ${plural(t.sets - 1, 'sériu', 'série', 'sérií')}`, change: { kind: 'template', id: t.id, set: { sets: t.sets - 1 } } })
    else if (lo > 0 && have < lo && t.sets < 5) out.push({ id, exercise_id: e.id, title: `${e.name}: skús pridať sériu`, why: `${why} ${MUSCLE_NAME[m]} má za 7 dní iba ${num(have)} vážených sérií, tvoj cieľ je aspoň ${lo}.`, label: `Pridať na ${plural(t.sets + 1, 'sériu', 'série', 'sérií')}`, change: { kind: 'template', id: t.id, set: { sets: t.sets + 1 } } })
    else { const alt = e.alternatives[0]; out.push({ id, exercise_id: e.id, title: `${e.name}: nehýbe sa`, why: `${why} Série aj RIR sú v poriadku, preto skús iný rozsah opakovaní${alt ? ` alebo na pár týždňov ${c.get(alt).name}` : ''}.`, ...(alt ? { label: `Vymeniť za ${c.get(alt).name}`, change: { kind: 'swap', id: t.id, exercise_id: alt } as Change } : {}) }) }
  }
  return out
}
/** Odľahčenie sa navrhne, až keď naraz klesajú aspoň tri cviky, alebo dva a hlásiš zlú regeneráciu. */
export const deloadTip = (ids: string[], c: Ctx, tired: boolean): Tip | null => {
  const down = [...new Set(ids)].filter(id => { const p = points(id, c.hist, c.get); return p.length && +c.now - Date.parse(p.at(-1)!.at) < 10 * DAY && falling(p) }); if (down.length < (tired ? 2 : 3)) return null
  return { id: `deload:${down.join()}`, title: 'Zváž odľahčený týždeň', why: `Naraz klesá výkon v cvikoch: ${down.map(i => c.get(i).name).join(', ')}.${tired ? ' Aj v regenerácii si zapísal únavu.' : ''} Týždeň s menším objemom býva v takej chvíli rozumnejší než pridávanie.`, label: 'Zapnúť deload na 7 dní', change: { kind: 'mode', mode: 'deload', days: 7 } }
}
/** Dlhodobo zanedbané svaly: priemer posledných 4 týždňov pod polovicou dolnej hranice cieľa. */
export const neglected = (weeks: { loads: Loads }[], targets: Record<MuscleId, [number, number]>) => weeks.length < 4 ? [] : (Object.keys(targets) as MuscleId[]).filter(m => targets[m][0] > 0).map(m => ({ m, avg: avg(weeks.slice(-4).map(w => w.loads[m].weighted)) })).filter(x => x.avg < targets[x.m][0] / 2)
