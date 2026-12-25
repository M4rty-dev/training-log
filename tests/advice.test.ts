import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import { expect, it } from 'vitest'
import { BUILTIN } from '../src/data/exercises'
import { SOURCES, TOPICS } from '../src/data/learn'
import { seedPlanDays, seedTemplateExercises } from '../src/data/plan'
import type { Checkin, Event, Experiment, Session, SportData, WatchDay, WorkoutExercise, WorkoutSet } from '../src/db/types'
import { overlaps } from '../src/db/activities'
import { TARGETS } from '../src/logic/analysis'
import { QUESTIONS, answer, type Data } from '../src/logic/ask'
import { sides, slope } from '../src/logic/lab'
import { liftChange, report } from '../src/logic/periods'
import { verdict } from '../src/logic/recovery'
import { spoken } from '../src/logic/spoken'
import { zip } from '../src/logic/zip'
import type { Full } from '../src/ui/hooks'

const NOW = new Date('2026-12-23T20:00:00'), D = 864e5, get = (id: string) => BUILTIN.find(e => e.id === id)!, ago = (d: number) => new Date(+NOW - d * D).toISOString(), day = (d: number) => ago(d).slice(0, 10)
const lift = (d: number, ex: string, w: number, reps: number[], rir: number | null = 2): Full => ({ session: { id: `${ex}${d}`, sport: 'strength', title: 'T', template_id: null, status: 'done', started_at: ago(d), ended_at: new Date(+NOW - d * D + 36e5).toISOString(), note: '', data: {} } as unknown as Session, items: [{ we: { exercise_id: ex, variant: '' } as WorkoutExercise, sets: reps.map(r => ({ type: 'work', weight_kg: w, reps: r, rir, done: true, done_at: null, seconds: null, meters: null }) as WorkoutSet) }] })
const sport = (d: number, s: Session['sport'], data: SportData): Full => ({ session: { id: s + d, sport: s, title: s, template_id: null, status: 'done', started_at: ago(d), ended_at: new Date(+NOW - d * D + 18e5).toISOString(), note: '', data } as unknown as Session, items: [] })
const sort = (a: Full[]) => a.sort((x, y) => y.session.started_at.localeCompare(x.session.started_at)), C = (id: string, f: Partial<Checkin>) => ({ id, sleep_h: null, sleep_q: null, energy: null, soreness: null, stress: null, motivation: null, resting_hr: null, hrv: null, pain: '', note: '', ...f }) as Checkin, W = (id: string, f: Partial<WatchDay>) => ({ id, resting_hr: null, hrv: null, sleep_s: null, vo2max: null, steps: null, ...f }) as WatchDay
const data = (hist: Full[], f: Partial<Data> = {}): Data => ({ hist: sort(hist), get, targets: TARGETS, factor: .5, template: seedTemplateExercises, checkins: [], days: [], events: [], inc: () => 2.5, now: NOW, ...f })

it('regenerácia: bez údajov nič nehádže, bolesť má prednosť', () => {
  expect(verdict(undefined, undefined, [], [], 0, NOW).level).toBe('unknown'); expect(verdict(C('x', { sleep_h: 8.5, energy: 4 }), undefined, [], [], 0, NOW).level).toBe('plan'); expect(verdict(C('x', { sleep_h: 6, energy: 2 }), undefined, [], [], 0, NOW).level).toBe('hold'); expect(verdict(C('x', { sleep_h: 5, energy: 1, soreness: 5 }), undefined, [], [], 0, NOW).level).toBe('less'); expect(verdict(C('x', { sleep_h: 5, energy: 1, soreness: 5, stress: 5 }), undefined, [], [], 0, NOW).level).toBe('rest'); expect(verdict(C('x', { sleep_h: 9, energy: 5, pain: 'koleno' }), undefined, [], [], 0, NOW)).toMatchObject({ level: 'pain' })
  const base = Array.from({ length: 10 }, (_, i) => W(day(i + 1), { resting_hr: 50 })); expect(verdict(undefined, W(day(0), { resting_hr: 58 }), base, [], 0, NOW).signals).toEqual([{ bad: true, text: 'Pokojový tep 58, bežne máš 50' }]); expect(verdict(undefined, W(day(0), { resting_hr: 58 }), base.slice(0, 3), [], 0, NOW).signals, 'málo dní na porovnanie').toEqual([])
  expect(verdict(undefined, W(day(0), { resting_hr: 58 }), base, [], 0, NOW).level, 'samotné hodinky tréning nezrušia').toBe('plan')
})
it('odpovede trénera sú podložené a pri nedostatku dát to povedia', () => {
  for (const [q, , ex] of QUESTIONS) { const a = answer(q, data([]), ex ? 'bench-press' : undefined); expect(a.text[0], q).toMatch(/málo údajov/) }
  const flat = [30, 24, 18, 12, 6, 1].map(d => lift(d, 'bench-press', 60, [8, 8, 8])), s = answer('stuck', data(flat), 'bench-press'); expect(s.text[0]).toBe('Výkon stojí na mieste.'); expect(s.from).toContain('60×8'); expect(answer('stuck', data([lift(9, 'bench-press', 60, [8]), lift(2, 'bench-press', 62.5, [8])]), 'bench-press').text.join()).toContain('Zatiaľ to ide hore'); expect(answer('weight', data([lift(2, 'bench-press', 60, [10, 10, 10])]), 'bench-press').text[0]).toContain('Zostaň'); expect(answer('weight', data([lift(2, 'incline-db-press', 24, [10, 10, 10])]), 'incline-db-press').text[0]).toBe('Zvýš váhu na 26,5 kg.')
  expect(answer('neglect', data(flat)).text[0]).toContain('Najmenej dostáva'); const e = { title: 'Polus', held_on: '2027-01-28', discipline: 'stairs', floors: 19, previous_s: 311, goal_s: 240, taper_days: 5 } as Event, p = answer('event', data([sport(5, 'stairs', { floors: 19, result_s: 262 })], { events: [e] })); expect(p.text[0]).toBe('Polus je o 36 dní.'); expect(p.text.join(' ')).toContain('4:22'); expect(p.text.join(' ')).toContain('12,6 s na poschodie'); expect(p.missing).toBeUndefined(); expect(answer('event', data([], { events: [e] })).missing).toContain('19 poschodí')
  expect(answer('best', data([28, 21, 14, 7].map((d, i) => lift(d, 'bench-press', 60 + i * 2.5, [8])))).text[0]).toMatch(/Bench Press: \+/); expect(answer('cardio', data([sport(20, 'stairs', { floors: 19, result_s: 300 }), sport(2, 'stairs', { floors: 19, result_s: 270 }), sport(1, 'stairs', { floors: 10, result_s: 120 })])).text).toEqual(['Schody na 19 poschodí: prvý čas 5:00, posledný 4:30.'])
})
it('obdobia: čo sa nemeralo, je prázdne, porovnávajú sa iba spoločné cviky', () => {
  const h = sort([lift(10, 'bench-press', 60, [8, 8]), lift(9, 'pec-deck', 40, [10]), lift(3, 'bench-press', 66, [8, 8]), sport(2, 'crossfit', {})]), at = (d: number) => { const x = new Date(+NOW - d * D); x.setHours(0, 0, 0, 0); return x }, r = (a: number, b: number) => report({ from: at(a), to: at(b) }, h, get, [], [], seedPlanDays, () => false, NOW), a = r(13, 6), b = r(6, -1); expect(a).toMatchObject({ count: 2, sets: 3, weight: null, sleep: null, stairs: null }); expect(b).toMatchObject({ count: 2, days: 7 }); expect(liftChange(a, b)).toEqual([{ id: 'bench-press', pct: expect.closeTo(10, 5) }]); expect(b.plan).toBe(0)
})
it('pokus: sklon z viacerých tréningov, málo dát nič netvrdí', () => {
  expect(slope([[0, 100], [1, 102], [2, 104]])).toBeCloseTo(1.96, 1); expect(slope([[0, 100], [1, 102]])).toBeNull(); const e = { start_on: day(56), split_on: day(28), end_on: day(0), exercises: 'bench-press' } as Experiment, h = sort([...[55, 48, 41, 34].map(d => lift(d, 'bench-press', 60, [8])), ...[27, 20, 13, 6].map((d, i) => lift(d, 'bench-press', 60 + i * 2, [8, 8]))]), [a, b] = sides(e, h, get, [], []); expect(a.growth.get('bench-press')).toBeCloseTo(0); expect(b.growth.get('bench-press')!).toBeGreaterThan(2); expect([a.sessions, b.sessions]).toEqual([4, 4]); expect(b.sets).toBeGreaterThan(a.sets); expect(a.energy).toBeNull()
})
it('diktovanie', () => { expect(spoken('25 kilogramov, 10 opakovaní, RIR 2')).toEqual({ weight_kg: 25, reps: 10, rir: 2 }); expect(spoken('dvadsať kíl osem opakovaní')).toEqual({ weight_kg: 20, reps: 8, rir: null }); expect(spoken('22,5 kg 12x rezerva jeden')).toEqual({ weight_kg: 22.5, reps: 12, rir: 1 }); expect(spoken('30 8 2')).toEqual({ weight_kg: 30, reps: 8, rir: 2 }); expect(spoken('ahoj')).toEqual({ weight_kg: null, reps: null, rir: null }) })
it('párovanie s hodinkami podľa prekryvu', () => { const s = { started_at: '2026-12-20T16:00:00Z', ended_at: '2026-12-20T17:00:00Z' }; expect(overlaps({ started_at: '2026-12-20T16:05:00Z', duration_s: 3300 }, s)).toBe(true); expect(overlaps({ started_at: '2026-12-20T16:50:00Z', duration_s: 3600 }, s)).toBe(false); expect(overlaps({ started_at: '2026-12-20T18:00:00Z', duration_s: 3600 }, s)).toBe(false) })
it('ZIP otvorí bežný program', async () => { const b = zip([{ name: 'fotka-á.jpg', data: new Uint8Array([1, 2, 3]), date: NOW }, { name: 'b.jpg', data: new Uint8Array(1000).fill(7), date: NOW }]); fs.writeFileSync('/tmp/t.zip', Buffer.from(await b.arrayBuffer())); const o = execFileSync('python3', ['-c', 'import zipfile;z=zipfile.ZipFile("/tmp/t.zip");print(z.testzip(),z.namelist(),len(z.read("b.jpg")))']).toString().trim(); expect(o).toBe("None ['fotka-á.jpg', 'b.jpg'] 1000") })
it('každá téma má zdroj s odkazom a každý zdroj sa používa', () => { for (const t of TOPICS) { expect(t.sources.length, t.id).toBeGreaterThan(0); for (const s of t.sources) expect(SOURCES[s]?.url, s).toMatch(/^https:/) } expect(Object.keys(SOURCES).filter(k => !TOPICS.some(t => t.sources.includes(k)))).toEqual([]) })
it('rekordy sú rovnaké, ako keby sa rátali zakaždým z celej histórie', async () => {
  const { records } = await import('../src/logic/summary'), { recordIn } = await import('../src/logic/training'); let r = 7; const rnd = (n: number) => (r = (r * 1103515245 + 12345) & 0x7fffffff) % n, h = sort(Array.from({ length: 60 }, (_, i) => lift(60 - i, ['bench-press', 'pull-up', 'pec-deck'][rnd(3)], rnd(4) * 2.5 + 40, Array.from({ length: 3 }, () => rnd(14) + 1))))
  const slow: string[] = [], past = new Map<string, WorkoutSet[]>(); for (const f of [...h].reverse()) for (const i of f.items) { const id = i.we.exercise_id, p = past.get(id) ?? [], mine: WorkoutSet[] = []; let w = ''; for (const s of i.sets) { const x = p.length ? recordIn(s, [...p, ...mine], get(id).measure) : null; if (x) w = `${f.session.id}:${x}:${s.reps}`; mine.push(s) } if (w) slow.push(w); past.set(id, [...p, ...mine]) }
  expect(slow.length).toBeGreaterThan(5); expect(records(h, get).reverse().map(x => `${x.session_id}:${x.what}:${x.set.reps}`)).toEqual(slow)
})
