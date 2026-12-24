import { describe, expect, it } from 'vitest'
import { BUILTIN } from '../src/data/exercises'
import { MUSCLE_NAME } from '../src/data/muscles'
import { seedTemplateExercises } from '../src/data/plan'
import { addDays, clock, isoDay, weekStart } from '../src/logic/dates'
import { advise, e1rm, rampSets, recordIn, restLeft, tonnage, type SetLike } from '../src/logic/training'

const S = (w: number, reps: number[], rir: number | null = 2, type: SetLike['type'] = 'work'): SetLike[] => reps.map(r => ({ type, weight_kg: w, reps: r, rir, done: true }))
const T = { sets: 3, rep_min: 6, rep_max: 10, target_rir: 2 }

describe('double progression', () => {
  it('10/10/10 pri RIR 2 pridá najmenší krok', () => expect(advise(T, [S(24, [10, 10, 10])], 2, 'wr')).toMatchObject({ kind: 'up', weight: 26 }))
  it('10/9/8 nechá váhu', () => expect(advise(T, [S(24, [10, 9, 8])], 2, 'wr')).toMatchObject({ kind: 'hold', weight: 24 }))
  it('10/10/10 pri RIR 0 nechá váhu', () => expect(advise(T, [S(24, [10, 10, 10], 0)], 2, 'wr')).toMatchObject({ kind: 'hold', weight: 24 }))
  it('chýbajúce RIR prizná', () => { const a = advise(T, [S(24, [10, 10, 10], null)], 2, 'wr'); expect(a.kind).toBe('up'); expect(a.why).toContain('RIR nebolo') })
  it('raz pod hranicou neznižuje, dvakrát áno', () => { expect(advise(T, [S(26, [6, 5, 5]), S(24, [10, 10, 10])], 2, 'wr').kind).toBe('check'); expect(advise(T, [S(26, [6, 5, 5]), S(26, [6, 6, 5])], 2, 'wr')).toMatchObject({ kind: 'down', weight: 24 }) })
  it('nedokončené série nepridajú váhu', () => expect(advise(T, [S(24, [10, 10])], 2, 'wr').kind).toBe('hold'))
  it('rozcvička a back-off nerozhodujú', () => expect(advise(T, [[...S(10, [12], null, 'warmup'), ...S(24, [10, 10, 10]), ...S(18, [5], 0, 'backoff')]], 2, 'wr').kind).toBe('up'))
  it('dopomoc ide opačným smerom', () => expect(advise(T, [S(30, [10, 10, 10])], 5, 'as')).toMatchObject({ kind: 'up', weight: 25 }))
  it('bez histórie nevymýšľa váhu', () => expect(advise(T, [], 2, 'wr').weight).toBeNull())
})
describe('objem a rekordy', () => {
  it('jednoručky sa rátajú dvakrát, rozcvička nie', () => { expect(tonnage(S(24, [10, 10]), { measure: 'wr', sides: 2 })).toBe(960); expect(tonnage(S(24, [10], null, 'warmup'), { measure: 'wr', sides: 1 })).toBe(0); expect(tonnage(S(30, [40]), { measure: 'wd', sides: 2 })).toBe(0); expect(tonnage(S(20, [8]), { measure: 'as', sides: 1 })).toBe(0) })
  it('e1RM', () => { expect(e1rm(100, 1)).toBe(100); expect(e1rm(90, 10)).toBeCloseTo(120); expect(e1rm(40, 15)).toBeNull() })
  it('rekord', () => {
    const p = S(24, [10, 9]); expect(recordIn(S(26, [6])[0], p, 'wr')).toBe('najvyššia váha'); expect(recordIn(S(24, [11])[0], p, 'wr')).toBe('odhad 1RM'); expect(recordIn(S(24, [10])[0], p, 'wr')).toBeNull(); expect(recordIn(S(24, [10])[0], [], 'wr')).toBeNull()
    expect(recordIn(S(20, [15])[0], S(20, [14]), 'wr')).toBe('opakovania s touto váhou'); expect(recordIn(S(20, [9])[0], p, 'wr')).toBeNull(); expect(recordIn(S(26, [6], null, 'warmup')[0], p, 'wr')).toBeNull(); expect(recordIn(S(0, [9])[0], S(0, [8]), 'bw')).toBe('opakovania s touto váhou')
  })
  it('nábeh objemu', () => { expect(rampSets(3, 60)).toBe(2); expect(rampSets(2, 60)).toBe(1); expect(rampSets(1, 30)).toBe(1); expect(rampSets(3, 100)).toBe(3) })
})
describe('čas', () => {
  it('pauza podľa uloženého konca', () => { const t = 1_000_000; expect(restLeft({ ends_at: t + 90_000 }, t)).toBe(90); expect(restLeft({ ends_at: t + 90_000 }, t + 300_000)).toBeLessThan(0) })
  it('týždeň začína pondelkom', () => { expect(isoDay(weekStart(new Date(2026, 11, 27, 23, 59)))).toBe('2026-12-21'); expect(isoDay(addDays(new Date(2026, 9, 24), 2))).toBe('2026-10-26'); expect(clock(3725)).toBe('1:02:05') })
})
describe('databáza cvikov', () => {
  it('je úplná a odkazy sedia', () => {
    expect(BUILTIN.length).toBeGreaterThanOrEqual(100); expect(new Set(BUILTIN.map(e => e.id)).size).toBe(BUILTIN.length); expect(new Set(BUILTIN.map(e => e.name)).size).toBe(BUILTIN.length)
    const ids = new Set(BUILTIN.map(e => e.id)); const bad: string[] = []
    for (const e of BUILTIN) { if (!e.primary.length || !e.technique || !e.mistakes.length || !e.alternatives.length) bad.push(e.id + ' neúplný'); for (const m of [...e.primary, ...e.secondary]) if (!MUSCLE_NAME[m]) bad.push(e.id + ' sval ' + m); for (const a of e.alternatives) if (!ids.has(a) || a === e.id) bad.push(e.id + ' alternatíva ' + a); if (e.primary.some(m => e.secondary.includes(m))) bad.push(e.id + ' sval dvakrát'); if (![1, 2].includes(e.sides) || Number.isNaN(e.increment_kg)) bad.push(e.id + ' čísla') }
    expect(bad).toEqual([]); for (const x of seedTemplateExercises) expect(ids.has(x.exercise_id), x.exercise_id).toBe(true)
  })
})
