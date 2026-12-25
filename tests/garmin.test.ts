import { expect, it } from 'vitest'
import { chunks, connect, pullActivities, pullDays, sportOf, toActivity, toDays } from '../supabase/functions/garmin/garmin'

const JWT = 'aaa.bbb.ccc', none = async () => {}
const server = (f: (url: URL, i: RequestInit) => Response | Promise<Response>) => (async (u: string, i: RequestInit) => f(new URL(u), i)) as unknown as typeof fetch
const A = { activityId: 987, activityName: 'CrossFit', startTimeGMT: '2026-12-20 16:30:00', activityType: { typeKey: 'indoor_cardio' }, duration: 3601.4, averageHR: 141, maxHR: 182, aerobicTrainingEffect: 3.24, hrTimeInZone_1: 600.2, hrTimeInZone_4: 900, poolLength: null, calories: 512 }

it('token je obyčajný text a kľúč ide iba v hlavičke', async () => { const seen: [string, string][] = []; const c = await connect('kluc', server((u, i) => { seen.push([u.pathname + u.search, (i.headers as Record<string, string>).Authorization]); return new Response(u.pathname.endsWith('/token') ? JWT : '[]') }), none); await c.get('/x', { a: 1 }); expect(seen).toEqual([['/personalapitoken-service/personal-api/personal-api-key/token', 'ApiKey kluc'], ['/x?a=1', `Bearer ${JWT}`]]) })
it('zlý kľúč, výpadok, limit a vypršaný token', async () => {
  await expect(connect('x', server(() => new Response('', { status: 401 })), none)).rejects.toThrow('neplatí'); await expect(connect('x', server(() => new Response('<html>')), none)).rejects.toThrow('nevydal')
  let n = 0; await expect(connect('x', server(() => { n++; return new Response('', { status: 503 }) }), none)).rejects.toThrow('výpadok'); expect(n).toBe(3)
  n = 0; const c = await connect('x', server(u => u.pathname.endsWith('/token') ? new Response(JWT) : ++n < 3 ? new Response('', { status: 429 }) : new Response('[1]')), none); expect(await c.get('/a')).toEqual([1])
  const d = await connect('x', server(u => u.pathname.endsWith('/token') ? new Response(JWT) : new Response('', { status: 401 })), none); await expect(pullDays(d, '2026-12-01', '2026-12-02')).rejects.toThrow('vypršal'); await expect(connect('x', server(() => { throw new TypeError('net') }), none)).rejects.toThrow('neodpovedá')
})
it('aktivita: čas v UTC, chýbajúce hodnoty ostanú prázdne', () => {
  expect(toActivity(A)).toMatchObject({ id: 'garmin:987', sport: 'crossfit', started_at: '2026-12-20T16:30:00.000Z', duration_s: 3601, avg_hr: 141, te_aerobic: 3.2, te_anaerobic: null, distance_m: null, floors: null, data: { type: 'indoor_cardio', zones: [600, 0, 0, 900, 0] } })
  expect(toActivity({ ...A, activityId: null })).toBeNull(); expect(toActivity({ ...A, startTimeGMT: 'zle' })).toBeNull(); expect(toActivity({ ...A, activityName: 'Bazén', activityType: { typeKey: 'lap_swimming' }, poolLength: 2500, activeLengths: 40, averageSwolf: 44 })).toMatchObject({ sport: 'swim', data: { pool_m: 25, lengths: 40, swolf: 44 } })
})
it('druh športu', () => { expect(['strength_training', 'stair_climbing', 'treadmill_running', 'indoor_cycling', 'hiking', 'indoor_cardio'].map(t => sportOf(t))).toEqual(['strength', 'stairs', 'run', 'bike', 'walk', 'crossfit']); expect(sportOf('indoor_cardio', 'Cardio')).toBe('crossfit'); expect(sportOf('indoor_cardio', 'Spacince Running')).toBe('other'); expect(sportOf('indoor_cardio', 'Schody Polus')).toBe('stairs') })
it('denné údaje: čo hodinky nemajú, ostane null, prázdny deň sa neuloží', () => {
  const d = toDays({ data: [{ calendarDate: '2026-12-20', heartRate: { restingValue: 48 }, movement: { steps: { value: 9000 } }, stress: { avgLevel: -1 } }, { calendarDate: '2026-12-21', includesWellnessData: false }] }, [{ calendarDate: '2026-12-20', sleepTimeSeconds: 27000, deepSleepSeconds: 5000 }, { calendarDate: '2026-12-22', sleepTimeSeconds: null }], null, [{ generic: { calendarDate: '2026-12-20', vo2MaxPreciseValue: 54.26 } }, { generic: null }])
  expect(d).toEqual([{ id: '2026-12-20', resting_hr: 48, steps: 9000, floors: null, calories: null, stress: null, bb_high: null, bb_low: null, sleep_s: 27000, deep_s: 5000, light_s: null, rem_s: null, awake_s: null, sleep_score: null, hrv: null, hrv_status: null, vo2max: 54.3, distance_m: null }])
})
it('stránkovanie a úseky po 28 dňoch, nepodporovaný údaj nezhodí ostatné', async () => {
  const pages: string[] = [], c = await connect('x', server(u => { if (u.pathname.endsWith('/token')) return new Response(JWT); if (u.pathname.includes('activitylist')) { pages.push(u.searchParams.get('start')!); return Response.json(Array.from({ length: pages.length < 3 ? 50 : 7 }, (_, i) => ({ ...A, activityId: pages.length * 100 + i }))) } if (u.pathname.includes('hrv')) return new Response('', { status: 400 }); if (u.pathname.includes('dailysummaries')) return Response.json({ data: [{ calendarDate: u.searchParams.get('startDate'), heartRate: { restingValue: 50 } }] }); return new Response(null, { status: 204 }) }), none)
  expect((await pullActivities(c, '2026-10-01', '2026-12-24')).length).toBe(107); expect(pages).toEqual(['0', '50', '100']); expect(chunks('2026-10-01', '2026-12-24')).toEqual([['2026-10-01', '2026-10-28'], ['2026-10-29', '2026-11-25'], ['2026-11-26', '2026-12-23'], ['2026-12-24', '2026-12-24']]); expect((await pullDays(c, '2026-10-01', '2026-12-24')).map(d => d.id)).toEqual(['2026-10-01', '2026-10-29', '2026-11-26', '2026-12-24'])
})
