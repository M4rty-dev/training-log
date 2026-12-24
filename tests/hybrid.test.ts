import { beforeEach, expect, it } from 'vitest'
import { BUILTIN } from '../src/data/exercises'
import { seedTemplateExercises } from '../src/data/plan'
import { db, patch } from '../src/db/db'
import { wipe } from '../src/db/sync'
import { addSet, finishSession, historyOf, itemsOf, setWarmups, setsOf, startSession } from '../src/db/workout'
import type { Session, TemplateExercise, WorkoutExercise, WorkoutSet } from '../src/db/types'
import { TARGETS, balance, loads, points, weekly } from '../src/logic/analysis'
import { deloadTip, dropping, exerciseTips, falling, neglected, stalled } from '../src/logic/coach'
import { applyMode, modeOf } from '../src/logic/modes'
import { loadBar, parsePlates, warmups } from '../src/logic/plates'
import { estimate, shorten, usual } from '../src/logic/prep'
import type { Full } from '../src/ui/hooks'

const get = (id: string) => BUILTIN.find(e => e.id === id)!, NOW = new Date('2026-12-23T12:00:00')
const set = (weight_kg: number, reps: number, rir: number | null = 2, type: WorkoutSet['type'] = 'work', at = 0) => ({ type, weight_kg, reps, rir, seconds: null, meters: null, done: true, done_at: new Date(+NOW + at * 1000).toISOString() }) as WorkoutSet
/** days = pred koľkými dňami, od najstaršieho */
const hist = (ex: string, list: [number, WorkoutSet[]][], tpl = 'upper-a'): Full[] => list.map(([d, sets], i) => ({ session: { id: `${ex}-${i}`, started_at: new Date(+NOW - d * 864e5).toISOString(), ended_at: new Date(+NOW - d * 864e5 + 36e5).toISOString(), template_id: tpl, sport: 'strength' } as Session, items: [{ we: { exercise_id: ex, variant: '' } as WorkoutExercise, sets }] })).reverse()
const T = (id = 'bench-press', f = {}) => ({ id: 't1', exercise_id: id, sets: 3, rep_min: 6, rep_max: 10, target_rir: 2, rest_s: 150, superset: false, note: '', position: 0, template_id: 'x', ...f }) as TemplateExercise
const ctx = (h: Full[]) => ({ hist: h, get, week: loads(h.filter(f => +NOW - Date.parse(f.session.started_at) < 7 * 864e5), get), targets: TARGETS, now: NOW })

it('priame a nepriame série, rozcvička sa neráta', () => {
  const l = loads(hist('bench-press', [[1, [set(40, 8, null, 'warmup'), set(60, 8), set(60, 7), set(60, 6, 1)]]]), get)
  expect(l.ch).toMatchObject({ direct: 3, indirect: 0, weighted: 3, sessions: 1 }); expect(l.ch.rir).toBeCloseTo(5 / 3); expect(l.tr).toMatchObject({ direct: 0, indirect: 3, weighted: 1.5, rir: null }); expect(l.bi.weighted).toBe(0); expect(loads([], get).ch.last).toBeNull()
})
it('týždne sa delia od pondelka', () => { const w = weekly(hist('bench-press', [[9, [set(60, 8)]], [2, [set(60, 8), set(60, 8)]]]), get, NOW, 3); expect(w.map(x => x.loads.ch.direct)).toEqual([0, 1, 2]) })
it('predvolený plán sa zmestí do predvolených cieľov', () => {
  const h = ['upper-a', 'upper-b'].map((t, i) => ({ session: { id: t, started_at: NOW.toISOString() } as Session, items: seedTemplateExercises.filter(x => x.template_id === t).map(x => ({ we: { exercise_id: x.exercise_id } as WorkoutExercise, sets: Array.from({ length: x.sets }, () => set(10, 10)) })), i })), l = loads(h, get)
  const off = Object.entries(TARGETS).filter(([m, [lo, hi]]) => hi && (l[m as 'ch'].weighted < lo || l[m as 'ch'].weighted > hi)).map(([m, r]) => [m, l[m as 'ch'].weighted, r]); expect(off).toEqual([])
})
it('stagnácia, pokles a zlepšovanie', () => {
  const s = (w: number[], d = 5) => points('bench-press', hist('bench-press', w.map((x, i) => [(w.length - 1 - i) * d + 1, [set(x, 8), set(x, 8)]])), get)
  expect(stalled(s([60, 60, 60, 60, 60, 60]))).toBe(true); expect(stalled(s([60, 60, 60, 62.5, 62.5, 65]))).toBe(false); expect(stalled(s([60, 60, 60, 60]))).toBe(false); expect(stalled(s([60, 60, 60, 60, 60], 2)), 'krátke obdobie').toBe(false)
  expect(falling(s([60, 60, 60, 55, 54]))).toBe(true); expect(falling(s([60, 60, 60, 60, 55]))).toBe(false)
})
it('odporúčania hovoria, z čoho vychádzajú, a nič samé nemenia', () => {
  const flat = (rir: number) => hist('bench-press', [26, 21, 16, 11, 6, 1].map(d => [d, [set(60, 8, rir), set(60, 8, rir), set(60, 8, rir)]]))
  expect(exerciseTips(T(), ctx(flat(4)))[0].title).toContain('priveľká rezerva'); const t = exerciseTips(T(), ctx(flat(2)))[0]; expect(t.why).toContain('60×8, 60×8'); expect(t.change).toBeTruthy()
  const drop = hist('bench-press', [[5, [set(60, 10), set(60, 8), set(60, 6)]], [1, [set(60, 10), set(60, 7), set(60, 6)]]]); expect(dropping(points('bench-press', drop, get))).toBe(true); expect(exerciseTips(T(), ctx(drop))[0].change).toEqual({ kind: 'template', id: 't1', set: { rest_s: 180 } })
  expect(exerciseTips(T(), ctx([]))).toEqual([]); expect(exerciseTips(T(), ctx(hist('bench-press', [[60, [set(60, 8)]], [50, [set(50, 8)]]]))), 'staré dáta').toEqual([])
})
it('deload až pri viacerých cvikoch naraz', () => { const h = ['bench-press', 'lat-pulldown', 'preacher-curl'].flatMap(e => hist(e, [[20, 60], [16, 60], [12, 60], [6, 54], [2, 53]].map(([d, w]) => [d, [set(w, 8)]]))).sort((a, b) => b.session.started_at.localeCompare(a.session.started_at)), c = ctx(h); expect(deloadTip(['bench-press', 'lat-pulldown'], c, false)).toBeNull(); expect(deloadTip(['bench-press', 'lat-pulldown'], c, true)).not.toBeNull(); expect(deloadTip(['bench-press', 'lat-pulldown', 'preacher-curl'], c, false)!.why).toContain('Bench Press') })
it('zanedbané svaly a pomery', () => { const w = weekly(hist('bench-press', [[1, [set(60, 8)]]]), get, NOW, 4); expect(neglected(w, TARGETS).map(x => x.m)).toContain('la'); expect(balance(hist('bench-press', [[1, [set(60, 8), set(60, 8)]]]), get)[0]).toMatchObject({ x: 2, y: 0 }) })

it('režimy menia iba kópiu a dočasný režim skončí', () => {
  const a = seedTemplateExercises.filter(x => x.template_id === 'upper-a'); expect(applyMode(a, 'hybrid', 100).map(x => x.sets)).toEqual(a.map(x => x.sets)); expect(applyMode(a, 'deload', 100)[0]).toMatchObject({ sets: 2, target_rir: 3 }); expect(applyMode(a, 'strength', 100)[0]).toMatchObject({ rep_min: 4, rep_max: 6, rest_s: 240 }); expect(a[0].rep_max).toBe(10)
  expect(modeOf({ mode: 'deload', mode_until: '2026-12-22' }, NOW)).toBe('hybrid'); expect(modeOf({ mode: 'deload', mode_until: '2026-12-23' }, NOW)).toBe('deload'); expect(modeOf({ mode: 'strength', mode_until: null }, NOW)).toBe('strength')
})
it('skrátenie sa zmestí do času a nechá hlavné cviky', () => {
  const a = seedTemplateExercises.filter(x => x.template_id === 'upper-a'); expect(shorten(a, 90, get).length).toBe(a.length)
  for (const m of [20, 30, 45, 60]) { const s = shorten(a, m, get); expect(estimate(s, get), `${m} min`).toBeLessThanOrEqual(m * 60 + 60); expect(s[0].exercise_id).toBe('incline-db-press'); expect(s.length).toBeGreaterThan(1) } expect(a[0].sets).toBe(3)
})
it('obvyklé trvanie je zo skutočných tréningov', () => { const h = hist('bench-press', [[3, []], [2, []], [1, []]]); expect(usual('upper-a', h)).toBe(3600); expect(usual('upper-a', h.slice(1))).toBeNull() })
it('kotúče: presne, najbližšie a podľa počtu', () => {
  const p = parsePlates('20x4, 10x2, 5x2, 2,5x2, 1.25x2'); expect(p).toEqual([[20, 4], [10, 2], [5, 2], [2.5, 2], [1.25, 2]])
  expect(loadBar(100, 20, p)).toEqual({ side: [20, 20], total: 100, exact: true }); expect(loadBar(82.5, 20, p)).toMatchObject({ side: [20, 10, 1.25], total: 82.5 }); expect(loadBar(63, 20, p)).toMatchObject({ total: 62.5, exact: false }); expect(loadBar(15, 20, p)).toMatchObject({ side: [], total: 20, exact: false }); expect(loadBar(500, 20, p).total).toBe(137.5)
})
it('rozcvička je ľahšia než pracovná váha a zaokrúhlená', () => {
  const o = { inc: 2.5, equipment: 'barbell' as const, measure: 'wr' as const, rep_max: 8, fresh: true, compound: true }; expect(warmups(80, o)).toEqual([{ weight_kg: 30, reps: 8 }, { weight_kg: 47.5, reps: 5 }, { weight_kg: 62.5, reps: 3 }]); expect(warmups(20, o)).toEqual([])
  expect(warmups(24, { ...o, equipment: 'dumbbell', inc: 2, fresh: false })).toEqual([{ weight_kg: 14, reps: 5 }]); expect(warmups(10, { ...o, equipment: 'cable', compound: false, fresh: false })).toEqual([]); expect(warmups(0, o)).toEqual([])
})

beforeEach(async () => { await db.open(); await wipe() })
it('každý stroj má vlastnú históriu a nabudúce sa ponúkne sám', async () => {
  const go = async (w: number, variant?: string) => { const id = await startSession('upper-a'), [x] = await itemsOf(id); if (variant !== undefined) await patch('workout_exercises', x.id, { variant }); const [s] = await setsOf(x.id); await patch('workout_sets', s.id, { weight_kg: w, reps: 8, done: true }); const v = (await itemsOf(id))[0].variant; await finishSession(id); await new Promise(r => setTimeout(r, 5)); return v }
  await go(20); await go(35, 'Modrý stroj'); expect(await go(37)).toBe('Modrý stroj'); expect((await historyOf('incline-db-press', undefined, 'Modrý stroj')).length).toBe(2); expect((await historyOf('incline-db-press', undefined, '')).length).toBe(1)
})
it('rozcvička sa vloží pred série a pri opakovaní sa nezdvojí', async () => { const id = await startSession('upper-a'), [x] = await itemsOf(id); await setWarmups(x.id, [{ weight_kg: 10, reps: 8 }, { weight_kg: 15, reps: 4 }]); await setWarmups(x.id, [{ weight_kg: 12, reps: 8 }]); await addSet(x.id); const s = await setsOf(x.id); expect(s.map(y => [y.type, y.weight_kg])).toEqual([['warmup', 12], ['work', null], ['work', null], ['work', null], ['work', null]]); expect(new Set(s.map(y => y.position)).size).toBe(5) })
it('režim sa použije pri štarte', async () => { await patch('user_settings', 'me', { mode: 'recovery' }); const id = await startSession('upper-a'), [x] = await itemsOf(id); expect(x).toMatchObject({ sets: 2, target_rir: 4 }) })
