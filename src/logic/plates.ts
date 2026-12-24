import type { Equipment, Measure } from '../data/exercises'
/** "20x4,10x2" = štyri dvadsiatky a dve desiatky spolu */
export const parsePlates = (s: string): [number, number][] => [...s.matchAll(/(\d+(?:[.,]\d+)?)\s*[x×*]\s*(\d+)/g)].map(m => [+m[1].replace(',', '.'), +m[2]] as [number, number]).filter(([k, n]) => k > 0 && k <= 50 && n > 0 && n <= 40).sort((a, b) => b[0] - a[0])
export const DEFAULT_PLATES = '25x4, 20x4, 15x2, 10x4, 5x4, 2.5x4, 1.25x4'
/** Najbližšia dosiahnuteľná váha a kotúče na jednu stranu. Pri rovnosti ľahšia váha, potom menej kotúčov. */
export const loadBar = (target: number, bar: number, plates: [number, number][]) => {
  const U = 100, want = Math.max(0, Math.round((target - bar) / 2 * U)), best = new Map<number, number[]>([[0, []]])
  for (const [k, total] of plates) { /* kópia je nutná, mapa sa počas prechodu mení */ const w = Math.round(k * U), n = Math.floor(total / 2); for (const [sum, list] of [...best]) for (let i = 1; i <= n; i++) { const s = sum + w * i; if (s > want + 2500) break; const l = [...list, ...Array<number>(i).fill(k)], o = best.get(s); if (!o || o.length > l.length) best.set(s, l) } }
  let pick = 0; for (const s of best.keys()) { const d = Math.abs(s - want), p = Math.abs(pick - want); if (d < p || (d === p && s < pick)) pick = s }
  const side = best.get(pick)!.sort((a, b) => b - a); return { side, total: bar + pick * 2 / U, exact: Math.abs(bar + pick * 2 / U - target) < .005 }
}
export interface Warm { weight_kg: number; reps: number }
/**
 * Rozcvička podľa pracovnej váhy. fresh = sval ešte nebol dnes zahriaty predchádzajúcim cvikom.
 * Ťažké cviky dostanú viac krokov s klesajúcimi opakovaniami, aby nepridali únavu.
 */
export const warmups = (work: number, o: { inc: number; equipment: Equipment; measure: Measure; rep_max: number; fresh: boolean; compound: boolean; bar?: number }): Warm[] => {
  if (o.measure !== 'wr' || work <= 0) return []
  const min = o.equipment === 'barbell' ? o.bar ?? 20 : 0, inc = o.inc > 0 ? o.inc : 1, r = (p: number) => Math.max(min, Math.floor(work * p / inc + 1e-9) * inc)
  const steps: [number, number][] = o.compound ? o.fresh ? work >= 40 && o.rep_max <= 10 ? [[.4, 8], [.6, 5], [.8, 3]] : [[.5, 8], [.75, 4]] : [[.6, 5]] : o.fresh ? [[.5, 10]] : []
  const out: Warm[] = []; for (const [p, reps] of steps) { const w = +r(p).toFixed(2); if (w > 0 && w < work && (out.at(-1)?.weight_kg ?? 0) < w) out.push({ weight_kg: w, reps }) } return out
}
