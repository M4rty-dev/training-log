import type { Sport } from '../db/types'
export const SPORT: Record<Sport, string> = { strength: 'Posilňovanie', crossfit: 'CrossFit', stairs: 'Schody', swim: 'Plávanie', run: 'Beh', bike: 'Bicykel', walk: 'Chôdza', other: 'Iný šport', rest: 'Oddych' }
export const sportColor = (s: Sport) => `var(--${s})`
