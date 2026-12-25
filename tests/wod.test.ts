import { describe, expect, it } from 'vitest'
import { BUILTIN } from '../src/data/exercises'
import { parseWod } from '../src/logic/wod'

describe('text z tabule', () => {
  it('Fran', () => expect(parseWod('FRAN\n21-15-9\nThrusters 43/30 kg\nPull-ups')).toMatchObject({ title: 'Fran', type: 'fortime', load: 43, moves: ['thruster', 'kipping-pull-up'] }))
  it('AMRAP s minútami pred aj po', () => { expect(parseWod('AMRAP 12\n10 T2B\n15 KBS 24kg\n30 DU')).toMatchObject({ type: 'amrap', minutes: 12, load: 24, moves: ['toes-to-bar', 'kb-swing', 'double-under'] }); expect(parseWod("20 min AMRAP\n5 pull ups, 10 push ups, 15 air squats")).toMatchObject({ type: 'amrap', minutes: 20, moves: ['kipping-pull-up', 'push-up', 'back-squat'] }) })
  it('kolá na čas s limitom a librami', () => expect(parseWod('"Vianočný WOD"\n5 rounds for time\n400m run\n12 power cleans 95/65 lb\n9 burpees\nTime cap 18')).toMatchObject({ title: 'Vianočný WOD', type: 'rft', rounds: 5, cap: 18, load: 43, moves: ['run', 'power-clean', 'burpee'] }))
  it('power clean sa nepomýli s clean, handstand push-up s push-up', () => { expect(parseWod('3 power cleans').moves).toEqual(['power-clean']); expect(parseWod('6 handstand push-ups').moves).toEqual(['handstand-push-up']) })
  it('sila a vzpieranie', () => { expect(parseWod('Back squat 5x5 100 kg')).toMatchObject({ type: 'strength', load: 100 }); expect(parseWod('Snatch 6x2')).toMatchObject({ type: 'oly' }) })
  it('nič si nevymýšľa', () => expect(parseWod('zajtra zatvorené')).toMatchObject({ type: undefined, moves: [], load: undefined, minutes: undefined }))
  it('každý rozpoznaný cvik v appke naozaj je', () => { const ids = new Set(BUILTIN.map(e => e.id)); for (const w of ['clean and jerk', 'power clean', 'db snatch', 'push press', 's2o', 'strict press', 'bench', 'wall balls', 'ohs', 'front squat', 'rdl', 'sumo deadlift', 'deadlift', 'lunges', 'step ups', 'bmu', 'c2b', 'ring rows', 'ring dips', 'k2e', 'rope climb', 'ghd', 'sit-ups', 'box jumps', 'tgu', 'farmers carry', 'sandbag', 'sled', 'assault bike', 'ski', 'row']) { const m = parseWod(w).moves; expect(m, w).toHaveLength(1); expect(ids.has(m[0]), m[0]).toBe(true) } })
})
