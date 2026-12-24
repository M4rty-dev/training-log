import type { Mode, Settings } from '../db/types'
import { isoDay } from './dates'

interface M { name: string; sets: number; rir: number; rest: number; optional: boolean; what: string; care: string }
/** Režim mení iba práve spúšťaný tréning. Šablóny ostávajú, takže sa dá kedykoľvek vrátiť. */
export const MODES: Record<Mode, M> = {
  hybrid: { name: 'Hybrid Athlete', sets: 1, rir: 0, rest: 0, optional: true, what: 'Série a RIR podľa šablóny.', care: 'Posilňovanie sa zmestí medzi CrossFit a schody. Jeden deň v týždni nechaj voľný.' },
  hypertrophy: { name: 'Hypertrophy Priority', sets: 1.25, rir: 0, rest: 0, optional: true, what: 'O štvrtinu viac sérií, RIR podľa šablóny.', care: 'Viac sérií chce viac spánku a jedla. Ak výkon na CrossFite padá, vráť sa na Hybrid.' },
  strength: { name: 'Strength Priority', sets: 1, rir: 0, rest: 60, optional: true, what: 'Prvé dva cviky v rozsahu 4 až 6 opakovaní a o minútu dlhšie pauzy. Ostatné podľa šablóny.', care: 'Technika má prednosť pred váhou. Maximálky netreba skúšať.' },
  competition: { name: 'Competition Preparation', sets: .65, rir: 1, rest: 0, optional: false, what: 'Asi o tretinu menej sérií, o jedno opakovanie väčšia rezerva, voliteľné tréningy vypadnú.', care: 'Prednosť má disciplína, na ktorú sa chystáš. Posilňovanie iba udržiava.' },
  recovery: { name: 'Recovery Week', sets: .5, rir: 2, rest: 0, optional: false, what: 'Polovica sérií a výrazne väčšia rezerva, bez voliteľných tréningov.', care: 'Týždeň na zotavenie po ťažkom období alebo chorobe.' },
  deload: { name: 'Deload', sets: .6, rir: 1, rest: 0, optional: false, what: 'Asi 60 % sérií a väčšia rezerva. Váhy ostávajú podobné.', care: 'Zvyčajne stačí jeden týždeň.' },
}
/** Dočasný režim po dátume sám skončí a platí zase Hybrid. */
export const modeOf = (s: Pick<Settings, 'mode' | 'mode_until'>, now = new Date()): Mode => s.mode_until && s.mode_until < isoDay(now) ? 'hybrid' : s.mode
interface P { sets: number; rep_min: number; rep_max: number; target_rir: number | null; rest_s: number }
export const applyMode = <T extends P>(items: T[], mode: Mode, pct: number): T[] => { const m = MODES[mode]; return items.map((x, i) => { const heavy = mode === 'strength' && i < 2 && x.target_rir !== null && x.rep_max <= 12; return { ...x, sets: Math.max(1, Math.round(x.sets * m.sets * pct / 100)), target_rir: x.target_rir === null ? null : Math.min(5, x.target_rir + m.rir), ...(heavy ? { rep_min: 4, rep_max: 6, rest_s: Math.min(900, x.rest_s + m.rest) } : {}) } }) }
