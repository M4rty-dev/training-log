import type { Exercise, Measure } from '../data/exercises'
import type { SetType } from '../db/types'

export interface SetLike { type: SetType; weight_kg: number | null; reps: number | null; rir: number | null; seconds?: number | null; meters?: number | null; done: boolean }
export const SET_TYPE: Record<SetType, [string, string]> = { warmup: ['W', 'Rozcvičovacia'], work: ['', 'Pracovná'], drop: ['D', 'Drop set'], failure: ['F', 'Do zlyhania'], backoff: ['B', 'Back-off'] }

/** Rozcvička sa nikdy nepočíta do objemu, rekordov ani odporúčaní. */
export const isWork = (s: SetLike) => s.done && s.type !== 'warmup'
const loaded = (m: Measure) => m === 'wr' || m === 'bw'

/**
 * Objem v kg = váha × opakovania.
 * Jednoručky a cviky po jednej strane: zapisuje sa váha jednej ruky a opakovania jednej strany, preto sa násobí dvoma.
 * Vlastná váha: počíta sa iba pridaná záťaž. Dopomoc, čas a prenášanie sa do objemu nepočítajú.
 */
export const tonnage = (sets: SetLike[], ex: Pick<Exercise, 'measure' | 'sides'>) => loaded(ex.measure) ? sets.filter(isWork).reduce((a, s) => a + (s.weight_kg ?? 0) * (s.reps ?? 0) * ex.sides, 0) : 0

/** Odhad 1RM podľa Epleyho. Nad 12 opakovaní je príliš nepresný, preto sa neráta. */
export const e1rm = (w: number | null, r: number | null) => !w || !r || r > 12 ? null : r === 1 ? w : w * (1 + r / 30)

export interface Best { weight: number; e1rm: number; repsAt: Map<number, number>; reps: number; seconds: number }
export const bestOf = (sets: SetLike[], b: Best = { weight: 0, e1rm: 0, repsAt: new Map(), reps: 0, seconds: 0 }): Best => {
  for (const s of sets.filter(isWork)) { const w = s.weight_kg ?? 0, r = s.reps ?? 0; if (r > 0) { b.weight = Math.max(b.weight, w); b.e1rm = Math.max(b.e1rm, e1rm(w, r) ?? 0); b.repsAt.set(w, Math.max(b.repsAt.get(w) ?? 0, r)); b.reps = Math.max(b.reps, r) } b.seconds = Math.max(b.seconds, s.seconds ?? 0) }
  return b
}
/** Rekord oproti všetkému, čo bolo predtým. Úplne prvý tréning cviku rekordom nie je. */
export const recordIn = (s: SetLike, prev: SetLike[], measure: Measure): string | null => prev.some(isWork) ? recordOver(s, bestOf(prev), measure) : null
export const recordOver = (s: SetLike, b: Best, measure: Measure): string | null => {
  if (!isWork(s)) return null
  const w = s.weight_kg ?? 0, r = s.reps ?? 0
  if (measure === 't') return (s.seconds ?? 0) > b.seconds ? 'najdlhší čas' : null
  if (!loaded(measure) || r < 1) return null
  if (w > b.weight) return 'najvyššia váha'
  const e = e1rm(w, r)
  if (e && b.e1rm && e > b.e1rm + 1e-9) return 'odhad 1RM'
  if (r > Math.max(0, ...[...b.repsAt].filter(([x]) => x >= w).map(([, y]) => y))) return 'opakovania s touto váhou'
  return null
}

export interface Target { sets: number; rep_min: number; rep_max: number; target_rir: number | null }
export interface Advice { kind: 'start' | 'up' | 'hold' | 'check' | 'down'; weight: number | null; why: string }
const main = (sets: SetLike[]) => { const w = sets.filter(s => s.done && (s.type === 'work' || s.type === 'failure') && (s.reps ?? 0) > 0); const W = Math.max(0, ...w.map(s => s.weight_kg ?? 0)); return { W, at: w.filter(s => (s.weight_kg ?? 0) === W) } }
const round = (v: number) => Math.round(v * 100) / 100
const list = (a: SetLike[]) => a.map(s => s.reps).join('/')

/**
 * Double progression: najprv pridávaš opakovania, až na hornej hranici váhu.
 * history = pracovné série toho istého cviku, od posledného tréningu dozadu. Vždy je to iba návrh.
 */
export const advise = (t: Target, history: SetLike[][], inc: number, measure: Measure): Advice => {
  const past = history.map(main).filter(h => h.at.length)
  if (!past.length) return { kind: 'start', weight: null, why: measure === 'bw' ? `Prvýkrát: urob ${t.rep_min} až ${t.rep_max} opakovaní a nechaj si rezervu.` : `Prvýkrát: začni váhou, s ktorou dáš ${t.rep_max} opakovaní a ${t.target_rir ?? 2} by si ešte vládal.` }
  const { W, at } = past[0], help = measure === 'as', up = help ? Math.max(0, round(W - inc)) : round(W + inc), down = help ? round(W + inc) : Math.max(0, round(W - inc)), got = list(at)
  const rirs = at.map(s => s.rir).filter((x): x is number => x !== null), lowRir = t.target_rir !== null && rirs.some(r => r < t.target_rir!), noRir = t.target_rir !== null && !rirs.length
  const under = at.filter(s => s.reps! < t.rep_min).length
  if (under) {
    const prev = past[1], again = prev && prev.W === W && prev.at.some(s => s.reps! < t.rep_min)
    if (again && inc) return { kind: 'down', weight: down, why: `Druhýkrát po sebe pod ${t.rep_min} opakovaní (${got}). Váha je asi privysoká.` }
    return { kind: 'check', weight: W, why: `Minule ${got}, niečo bolo pod ${t.rep_min}. Raz to môže byť únava, skús rovnakú váhu.` }
  }
  if (at.length < t.sets) return { kind: 'hold', weight: W, why: `Minule ${at.length} z ${t.sets} sérií s touto váhou (${got}). Najprv dokonči všetky.` }
  if (at.every(s => s.reps! >= t.rep_max)) {
    if (lowRir) return { kind: 'hold', weight: W, why: `Minule ${got}, ale s menšou rezervou než RIR ${t.target_rir}. Zopakuj rovnakú váhu.` }
    if (!inc) return { kind: 'hold', weight: W, why: `Minule ${got}, horná hranica splnená. Pridaj opakovania alebo ťažší variant.` }
    return { kind: 'up', weight: up, why: `Minule ${got}, horná hranica splnená${noRir ? ' (RIR nebolo zapísané)' : ''}. ${help ? 'Uber dopomoc' : 'Pridaj'} ${String(inc).replace('.', ',')} kg.` }
  }
  return { kind: 'hold', weight: W, why: `Minule ${got}. Nechaj váhu a pridaj opakovania, cieľ je ${t.rep_max} v každej sérii.` }
}

/** Nábeh objemu: menej sérií na začiatok, vždy aspoň jedna. */
export const rampSets = (sets: number, pct: number) => Math.max(1, Math.round(sets * pct / 100))
export const restLeft = (r: { ends_at: number }, now: number) => Math.ceil((r.ends_at - now) / 1000)
