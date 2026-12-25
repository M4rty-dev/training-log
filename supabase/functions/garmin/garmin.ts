// Čítanie z oficiálneho Garmin Connect Personal API (https://developer.garmin.com/gc-developer-program/personal/personal-api/).
// Iba GET. Tu je všetko, čo závisí od Garminu, takže pri zmene ich rozhrania sa mení iba tento súbor.

/** Adresa sa dá zmeniť iba na serveri, slúži na testy. */
export const BASE = (globalThis as { Deno?: { env: { get: (k: string) => string | undefined } } }).Deno?.env.get('GARMIN_BASE_URL') ?? 'https://personal.connectapi.garmin.com'
export class GarminError extends Error { constructor(message: string, readonly status: number) { super(message) } }
type Fetch = typeof fetch
type J = Record<string, any>
export interface Client { get: (path: string, params?: Record<string, string | number>) => Promise<any> }

const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
/** 429 a výpadok servera sa skúsi znova s rastúcou pauzou, ostatné chyby hneď skončia. */
const retry = async (run: () => Promise<Response>, wait = sleep): Promise<Response> => {
  for (let i = 0; ; i++) {
    let r: Response | null = null; try { r = await run() } catch { if (i >= 2) throw new GarminError('Garmin neodpovedá', 0) }
    if (r && r.status !== 429 && r.status < 500) return r
    if (i >= 2) throw new GarminError(r?.status === 429 ? 'Garmin obmedzil počet požiadaviek' : 'Garmin má výpadok', r?.status ?? 0)
    const after = Number(r?.headers.get('retry-after')); if (after > 20) throw new GarminError('Garmin obmedzil počet požiadaviek', 429); await wait(after > 0 ? after * 1000 : 1500 * 2 ** i)
  }
}
/** Vymení kľúč za 24-hodinový token. Odpoveď je obyčajný text, nie JSON. */
export const connect = async (key: string, f: Fetch = fetch, wait = sleep): Promise<Client> => {
  const r = await retry(() => f(`${BASE}/personalapitoken-service/personal-api/personal-api-key/token`, { method: 'POST', headers: { Authorization: `ApiKey ${key}` }, signal: AbortSignal.timeout(20_000) }), wait)
  if (r.status === 401 || r.status === 403 || r.status === 400) throw new GarminError('Garmin kľúč neplatí alebo vypršal', 401)
  const token = (await r.text()).trim().replace(/^"|"$/g, ''); if (!r.ok || !/^[\w-]+\.[\w-]+\.[\w-]+$/.test(token)) throw new GarminError('Garmin nevydal token', r.status)
  return {
    get: async (path, params = {}) => {
      const q = new URLSearchParams(Object.entries(params).map(([k, v]) => [k, String(v)])), url = `${BASE}${path}${q.size ? '?' + q : ''}`
      const x = await retry(() => f(url, { headers: { Authorization: `Bearer ${token}`, Accept: 'application/json' }, signal: AbortSignal.timeout(20_000) }), wait)
      if (x.status === 204 || x.status === 404) return null
      if (x.status === 401) throw new GarminError('Garmin token vypršal', 401)
      if (!x.ok) throw new GarminError(`Garmin vrátil chybu ${x.status}`, x.status)
      const t = await x.text(); return t ? JSON.parse(t) : null
    },
  }
}

const n = (v: unknown, lo = -Infinity, hi = Infinity) => typeof v === 'number' && Number.isFinite(v) && v >= lo && v <= hi ? v : null
const int = (v: unknown, lo?: number, hi?: number) => { const x = n(v, lo, hi); return x === null ? null : Math.round(x) }
const one = (v: unknown, lo?: number, hi?: number) => { const x = n(v, lo, hi); return x === null ? null : Math.round(x * 10) / 10 }

export const sportOf = (type: string, name = '') => {
  const t = type.toLowerCase(), c = name.toLowerCase()
  if (/cross ?fit|\bwod\b/.test(c)) return 'crossfit'
  if (/stair|floor_climb/.test(t) || /schod|tower|tfa/.test(c)) return 'stairs'
  if (t === 'indoor_cardio' && (!c || /cardio/.test(c))) return 'crossfit' /* CrossFit sa na hodinkách spúšťa ako Cardio */
  if (/swim/.test(t)) return 'swim'
  if (/strength/.test(t)) return 'strength'
  if (/running|treadmill/.test(t)) return 'run'
  if (/cycl|biking/.test(t)) return 'bike'
  if (/walk|hik/.test(t)) return 'walk'
  return 'other'
}
/** Prázdne hodnoty sa nevymýšľajú: čo Garmin neposlal, ostane null. */
export const toActivity = (a: J) => {
  const t = typeof a.startTimeGMT === 'string' ? Date.parse(a.startTimeGMT.replace(' ', 'T').replace(/(\.\d{1,3})\d*$/, '$1').replace(/Z?$/, 'Z')) : n(a.beginTimestamp) ?? NaN
  if (!a.activityId || Number.isNaN(t)) return null
  const zones = [1, 2, 3, 4, 5].map(i => int(a[`hrTimeInZone_${i}`], 0)), swim = { pool_m: one((n(a.poolLength) ?? 0) / 100, 5, 400), lengths: int(a.activeLengths, 1), swolf: int(a.averageSwolf, 1), strokes: int(a.strokes, 1) }
  const data: J = { type: String(a.activityType?.typeKey ?? ''), ...(zones.some(z => z) ? { zones: zones.map(z => z ?? 0) } : {}), ...(n(a.movingDuration, 1) ? { moving_s: Math.round(a.movingDuration) } : {}), ...Object.fromEntries(Object.entries(swim).filter(([, v]) => v !== null)), ...(n(a.averageSpeed, .01) ? { speed: Math.round(a.averageSpeed * 1000) / 1000 } : {}), ...(int(a.steps, 1) ? { steps: int(a.steps) } : {}), ...(a.manualActivity ? { manual: true } : {}) }
  return {
    id: `garmin:${a.activityId}`, source: 'garmin', sport: sportOf(String(a.activityType?.typeKey ?? ''), String(a.activityName ?? '')), name: String(a.activityName ?? '').slice(0, 200), started_at: new Date(t).toISOString(), duration_s: int(a.duration, 0, 604_800) ?? 0,
    distance_m: one(a.distance, .1, 1e7), ascent_m: one(a.elevationGain, .1, 1e5), floors: one(a.floorsClimbed, .1, 1e4), avg_hr: int(a.averageHR, 20, 260), max_hr: int(a.maxHR, 20, 260), calories: int(a.calories, 1, 50_000),
    te_aerobic: one(a.aerobicTrainingEffect, 0, 5), te_anaerobic: one(a.anaerobicTrainingEffect, 0, 5), load: one(a.activityTrainingLoad, 0, 10_000), data, vo2: one(a.vO2MaxValue, 10, 100),
  }
}
export interface Day { id: string; resting_hr: number | null; sleep_s: number | null; deep_s: number | null; light_s: number | null; rem_s: number | null; awake_s: number | null; sleep_score: number | null; steps: number | null; floors: number | null; distance_m: number | null; calories: number | null; stress: number | null; hrv: number | null; hrv_status: string | null; bb_high: number | null; bb_low: number | null; vo2max: number | null }
const EMPTY = { resting_hr: null, sleep_s: null, deep_s: null, light_s: null, rem_s: null, awake_s: null, sleep_score: null, steps: null, floors: null, distance_m: null, calories: null, stress: null, hrv: null, hrv_status: null, bb_high: null, bb_low: null, vo2max: null }
/** Spojí tri zdroje do jedného riadku na deň. Deň, o ktorom hodinky nič nevedia, sa neuloží. */
export const toDays = (sum: J | null, sleeps: J[] | null, hrv: J | null, vo2: J[] | null): Day[] => {
  const m = new Map<string, Day>(), at = (d: unknown) => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d) ? m.get(d) ?? m.set(d, { id: d, ...EMPTY }).get(d)! : null
  for (const s of sum?.data ?? []) { const d = at(s.calendarDate); if (!d || s.includesWellnessData === false) continue; Object.assign(d, { resting_hr: int(s.heartRate?.restingValue, 25, 150), steps: int(s.movement?.steps?.value, 0, 200_000), floors: one(s.movement?.floorsAscended?.value, 0, 5000), calories: int(s.calories?.burnedTotal, 1, 30_000), stress: int(s.stress?.avgLevel, 0, 100), bb_high: int(s.bodyBattery?.maxValue, 0, 100), bb_low: int(s.bodyBattery?.minValue, 0, 100) }) }
  for (const s of sleeps ?? []) { if (!n(s.sleepTimeSeconds, 1)) continue; const d = at(s.calendarDate); if (d) Object.assign(d, { sleep_s: int(s.sleepTimeSeconds, 1, 86_400), deep_s: int(s.deepSleepSeconds, 0), light_s: int(s.lightSleepSeconds, 0), rem_s: int(s.remSleepSeconds, 0), awake_s: int(s.awakeSleepSeconds, 0), sleep_score: int(s.sleepScores?.overall?.value, 1, 100) }) }
  for (const h of hrv?.hrvSummaries ?? []) { if (!n(h.lastNightAvg, 1)) continue; const d = at(h.calendarDate); if (d) Object.assign(d, { hrv: int(h.lastNightAvg, 1, 300), hrv_status: h.status && !['NONE', 'INVALID'].includes(h.status) ? String(h.status) : null }) }
  for (const v of vo2 ?? []) { const g = v.generic; if (!g || !n(g.vo2MaxPreciseValue ?? g.vo2MaxValue, 10, 100)) continue; const d = at(g.calendarDate); if (d) d.vo2max = one(g.vo2MaxPreciseValue ?? g.vo2MaxValue) }
  return [...m.values()].filter(d => Object.entries(d).some(([k, v]) => k !== 'id' && v !== null))
}

const iso = (t: number) => new Date(t).toISOString().slice(0, 10), DAY = 864e5
/** Úseky po najviac 28 dňoch, lebo spánok má limit 31 dní na požiadavku. */
export const chunks = (from: string, to: string, size = 28): [string, string][] => { const o: [string, string][] = []; for (let a = Date.parse(from); a <= Date.parse(to); a += size * DAY) o.push([iso(a), iso(Math.min(a + (size - 1) * DAY, Date.parse(to)))]); return o }
export const pullActivities = async (c: Client, from: string, to: string) => { const out: NonNullable<ReturnType<typeof toActivity>>[] = []; for (let start = 0; start < 2000; start += 50) { const page: J[] = (await c.get('/activitylist-service/activities/search/activities', { start, limit: 50, startDate: from, endDate: to })) ?? []; out.push(...page.map(toActivity).filter(x => !!x)); if (page.length < 50) break } return [...new Map(out.map(a => [a.id, a])).values()] }
/** Keď jeden zdroj zlyhá (hodinky ho nepodporujú), ostatné sa uložia aj tak. Iba zlý token skončí celé. */
export const pullDays = async (c: Client, from: string, to: string) => {
  const soft = async (p: Promise<any>) => { try { return await p } catch (e) { if (e instanceof GarminError && [401, 429, 0].includes(e.status)) throw e; return null } }, out: Day[] = []
  for (const [a, b] of chunks(from, to)) out.push(...toDays(await soft(c.get('/usersummary-service/v2/dailysummaries', { startDate: a, endDate: b })), await soft(c.get('/sleep-service/sleep/dailySleepSummariesByDate', { startDate: a, endDate: b })), await soft(c.get(`/hrv-service/hrv/daily/${a}/${b}`)), await soft(c.get(`/metrics-service/metrics/maxmet/daily/${a}/${b}`))))
  return [...new Map(out.map(d => [d.id, d])).values()] /* databáza odmietne ten istý deň dvakrát v jednej dávke */
}
