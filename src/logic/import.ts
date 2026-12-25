import type { Exercise } from '../data/exercises'
import type { MuscleId } from '../data/muscles'
import type { Activity, HrSource, SetType } from '../db/types'
import { fitTime, readFit } from './fit'
import { nrm } from './format'
import { parseTime } from './time'

export type NewActivity = Omit<Activity, 'updated_at' | 'deleted' | 'dirty'>
/** Stabilný odtlačok: rovnaký súbor dá vždy rovnaké id, preto sa nenaimportuje dvakrát. */
export const hash = (s: string) => { let a = 0xdeadbeef, b = 0x41c6ce57; for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677) } a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909); b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909); return ((b >>> 0) * 2 ** 21 + (a >>> 11)).toString(36) }
const blank = { name: '', distance_m: null, ascent_m: null, floors: null, avg_hr: null, max_hr: null, hr_source: 'unknown' as HrSource, calories: null, te_aerobic: null, te_anaerobic: null, load: null, session_id: null, hidden: false }
const r1 = (v: number | null) => v === null || !Number.isFinite(v) ? null : Math.round(v * 10) / 10, rd = (v: number | null) => v === null || !Number.isFinite(v) ? null : Math.round(v)
/** Priebeh tepu zriedený na najviac 120 bodov, aby sa databáza nenafúkla. */
const thin = (hr: [number, number][]) => { const k = Math.ceil(hr.length / 120); return hr.filter((_, i) => i % k === 0) }
const hrOf = (hr: [number, number][]) => hr.length ? { avg_hr: Math.round(hr.reduce((a, x) => a + x[1], 0) / hr.length), max_hr: Math.max(...hr.map(x => x[1])) } : {}
const guess = (t: string): Activity['sport'] => { const s = nrm(t); return /cross ?fit|\bwod\b/.test(s) ? 'crossfit' : /stair|floor|schod/.test(s) ? 'stairs' : /swim|plav/.test(s) ? 'swim' : /strength|sila|posil/.test(s) ? 'strength' : /run|treadmill|beh/.test(s) ? 'run' : /cycl|bik|bicyk/.test(s) ? 'bike' : /walk|hik|chodz|turist/.test(s) ? 'walk' : /cardio/i.test(s) ? 'crossfit' : 'other' }

export const fromFit = (buf: ArrayBuffer, file: string): NewActivity[] => {
  const m = readFit(buf), n = (v: unknown) => typeof v === 'number' ? v : null, rec = m.filter(x => x.num === 20 && n(x.f[3]) && n(x.f[253])), strap = m.some(x => x.num === 23 && x.f[1] === 120 && (x.f[25] === 1 || x.f[25] === 0)) || m.some(x => x.num === 23 && x.f[25] === 3 && x.f[1] === 1), zone = m.find(x => x.num === 216 && x.f[0] === 18)?.f[2]
  const out = m.filter(x => x.num === 18).flatMap(({ f }): NewActivity[] => {
    const at = fitTime(f[2]), sec = n(f[8]) ?? n(f[7]); if (!at || sec === null) return []; const s0 = +at / 1000, s1 = s0 + (n(f[7]) ?? sec) / 1000 + 5, hr = rec.map(x => [+fitTime(x.f[253])! / 1000 - s0, n(x.f[3])!] as [number, number]).filter(x => x[0] >= -5 && x[0] <= s1 - s0)
    const sp = n(f[5]), su = n(f[6]), sport: Activity['sport'] = su === 16 ? 'stairs' : sp === 5 ? 'swim' : su === 20 ? 'strength' : sp === 1 || su === 1 ? 'run' : sp === 2 ? 'bike' : sp === 11 || sp === 17 ? 'walk' : su === 26 ? 'crossfit' : guess(file), z = Array.isArray(zone) ? zone : Array.isArray(f[65]) ? f[65] : null
    return [{ ...blank, id: `file:${hash(at.toISOString() + '|' + Math.round(sec / 1000))}`, source: 'fit', sport, started_at: at.toISOString(), duration_s: Math.round(sec / 1000), distance_m: n(f[9]) ? r1(n(f[9])! / 100) : null, ascent_m: rd(n(f[22])) || null, ...hrOf(hr), ...(n(f[16]) ? { avg_hr: n(f[16]) } : {}), ...(n(f[17]) ? { max_hr: n(f[17]) } : {}), hr_source: strap && hr.length ? 'strap' : 'unknown', calories: n(f[11]) || null, te_aerobic: n(f[24]) !== null ? r1(n(f[24])! / 10) : null, te_anaerobic: n(f[137]) !== null ? r1(n(f[137])! / 10) : null, data: { ...(z && z.length >= 6 ? { zones: z.slice(1, 6).map(x => Math.round(x / 1000)) } : z?.length === 5 ? { zones: z.map(x => Math.round(x / 1000)) } : {}), ...(sport === 'swim' && n(f[44]) ? { pool_m: n(f[44])! / 100 } : {}), ...(sport === 'swim' && n(f[47]) ? { lengths: n(f[47])! } : {}), ...(hr.length ? { hr: thin(hr).map(x => [Math.round(x[0]), x[1]] as [number, number]) } : {}) } }]
  }); if (!out.length) throw new Error('V súbore FIT nie je žiadna aktivita.'); return out
}
const el = (n: Element | Document, t: string) => [...n.getElementsByTagNameNS('*', t)], txt = (n: Element | Document, t: string) => el(n, t)[0]?.textContent?.trim() ?? null, val = (n: Element | Document, t: string) => { const v = txt(n, t); return v === null || v === '' || !Number.isFinite(+v) ? null : +v }
const xml = (t: string) => { const d = new DOMParser().parseFromString(t, 'application/xml'); if (d.getElementsByTagName('parsererror').length) throw new Error('Súbor sa nedá prečítať.'); return d }
export const fromTcx = (t: string, file: string): NewActivity[] => {
  const out = el(xml(t), 'Activity').flatMap((a): NewActivity[] => {
    const laps = el(a, 'Lap'), sum = (k: string) => laps.reduce((s, l) => s + (val(l, k) ?? 0), 0), at = Date.parse(txt(a, 'Id') ?? laps[0]?.getAttribute('StartTime') ?? ''); if (Number.isNaN(at)) return []
    const hr = el(a, 'Trackpoint').flatMap((p): [number, number][] => { const h = el(p, 'HeartRateBpm')[0], v = h && val(h, 'Value'), s = Date.parse(txt(p, 'Time') ?? ''); return v && !Number.isNaN(s) ? [[Math.round((s - at) / 1000), v]] : [] }), sec = Math.round(sum('TotalTimeSeconds')), max = Math.max(0, ...laps.map(l => { const m = el(l, 'MaximumHeartRateBpm')[0]; return m ? val(m, 'Value') ?? 0 : 0 }))
    return [{ ...blank, id: `file:${hash(new Date(at).toISOString() + '|' + sec)}`, source: 'tcx', sport: guess((a.getAttribute('Sport') ?? '') + ' ' + file), started_at: new Date(at).toISOString(), duration_s: sec, distance_m: r1(sum('DistanceMeters')) || null, calories: rd(sum('Calories')) || null, ...hrOf(hr), ...(max ? { max_hr: max } : {}), data: hr.length ? { hr: thin(hr) } : {} }]
  }); if (!out.length) throw new Error('V súbore TCX nie je žiadna aktivita.'); return out
}
const dist = (a: [number, number], b: [number, number]) => { const r = Math.PI / 180, x = Math.sin((b[0] - a[0]) * r / 2) ** 2 + Math.cos(a[0] * r) * Math.cos(b[0] * r) * Math.sin((b[1] - a[1]) * r / 2) ** 2; return 12_742_000 * Math.asin(Math.sqrt(x)) }
export const fromGpx = (t: string, file: string): NewActivity[] => {
  const out = el(xml(t), 'trk').flatMap((k): NewActivity[] => {
    const p = el(k, 'trkpt').map(x => ({ c: [+x.getAttribute('lat')!, +x.getAttribute('lon')!] as [number, number], e: val(x, 'ele'), t: Date.parse(txt(x, 'time') ?? ''), h: val(x, 'hr') })).filter(x => !Number.isNaN(x.t)); if (p.length < 2) return []
    let m = 0, up = 0, ref = p[0].e; for (let i = 1; i < p.length; i++) { m += dist(p[i - 1].c, p[i].c); const e = p[i].e; if (e !== null && ref !== null) { if (e - ref >= 2) { up += e - ref; ref = e } else if (e < ref) ref = e } }
    const sec = Math.round((p.at(-1)!.t - p[0].t) / 1000), hr = p.filter(x => x.h).map(x => [Math.round((x.t - p[0].t) / 1000), x.h!] as [number, number]), name = txt(k, 'name') ?? ''
    return [{ ...blank, id: `file:${hash(new Date(p[0].t).toISOString() + '|' + sec)}`, source: 'gpx', sport: guess(`${txt(k, 'type') ?? ''} ${name} ${file}`), name: name.slice(0, 200), started_at: new Date(p[0].t).toISOString(), duration_s: sec, distance_m: r1(m), ascent_m: rd(up) || null, ...hrOf(hr), data: hr.length ? { hr: thin(hr) } : {} }]
  }); if (!out.length) throw new Error('V súbore GPX chýbajú časy, takže sa z neho nedá zistiť tréning.'); return out
}

export const readCsv = (t: string): Record<string, string>[] => {
  const s = t.replace(/^\ufeff/, ''), first = s.split('\n')[0], sep = (first.match(/;/g)?.length ?? 0) > (first.match(/,/g)?.length ?? 0) ? ';' : ',', rows: string[][] = [[]]; let c = '', q = false
  for (let i = 0; i < s.length; i++) { const x = s[i]; if (q) { if (x === '"') { if (s[i + 1] === '"') { c += '"'; i++ } else q = false } else c += x } else if (x === '"') q = true; else if (x === sep) { rows.at(-1)!.push(c); c = '' } else if (x === '\n') { rows.at(-1)!.push(c.replace(/\r$/, '')); c = ''; rows.push([]) } else c += x }
  rows.at(-1)!.push(c.replace(/\r$/, '')); const h = rows[0].map(x => x.trim().toLowerCase()); return rows.slice(1).filter(r => r.some(x => x.trim())).map(r => Object.fromEntries(h.map((k, i) => [k, (r[i] ?? '').trim()])))
}
const cnum = (s?: string) => { const t = (s ?? '').replace(/\s/g, ''); if (!t || /^-+$/.test(t)) return null; const v = +(/,\d{3}(\D|$)/.test(t) && !/,\d{1,2}$/.test(t) ? t.replace(/,/g, '') : t.replace(',', '.')); return Number.isFinite(v) ? v : null }
/** CSV zo stránky Garmin Connect, zoznam aktivít v angličtine */
export const garminCsv = (rows: Record<string, string>[]): NewActivity[] => rows.flatMap((r): NewActivity[] => { const at = Date.parse((r.date ?? '').replace(' ', 'T')), sec = parseTime((r.time ?? '').replace(/[.,]\d+$/, '')); if (Number.isNaN(at) || sec === null) return []; const type = r['activity type'] ?? '', swim = /swim/i.test(type), d = cnum(r.distance); return [{ ...blank, id: `file:${hash(new Date(at).toISOString() + '|' + sec)}`, source: 'csv', sport: guess(type + ' ' + (r.title ?? '')), name: (r.title ?? '').slice(0, 200), started_at: new Date(at).toISOString(), duration_s: sec, distance_m: d ? r1(swim ? d : d * 1000) : null, ascent_m: rd(cnum(r['total ascent'])) || null, avg_hr: rd(cnum(r['avg hr'])) || null, max_hr: rd(cnum(r['max hr'])) || null, calories: rd(cnum(r.calories)) || null, te_aerobic: r1(cnum(r['aerobic te'])) || null, data: {} }] })

export interface ImpSet { type: SetType; weight_kg: number | null; reps: number | null; rir: number | null; seconds: number | null; meters: number | null }
export interface ImpSession { id: string; title: string; started_at: string; ended_at: string; note: string; open: boolean; items: { name: string; exercise_id: string | null; note: string; superset: string; sets: ImpSet[] }[] }
const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec']
export const when = (s: string) => { const m = s.match(/^(\d{1,2}) (\w{3})\w* (\d{4}),? (\d{1,2}):(\d{2})/), k = m ? MONTHS.indexOf(m[2].toLowerCase()) : -1; return m && k >= 0 ? new Date(+m[3], k, +m[1], +m[4], +m[5]) : new Date(s.replace(' ', 'T')) }
const span = (s?: string) => { if (!s) return null; const m = s.match(/^(?:(\d+)\s*h)?\s*(?:(\d+)\s*m(?:in)?)?\s*(?:(\d+)\s*s)?$/); return m && (m[1] || m[2] || m[3]) ? +(m[1] ?? 0) * 3600 + +(m[2] ?? 0) * 60 + +(m[3] ?? 0) : /^\d+$/.test(s) ? +s : parseTime(s) }
/** Iné appky píšu cviky inak: "Incline Bench Press (Dumbbell)". Porovnajú sa slová, nie poradie. */
const words = (s: string) => new Set(nrm(s).replace(/barbell|[()\-,]/g, ' ').replace(/\bdb\b/g, 'dumbbell').replace(/pull[- ]?ups?\b/g, 'pullup').replace(/chin[- ]?ups?\b/g, 'chinup').replace(/push[- ]?ups?\b/g, 'pushup').replace(/\b(machine|cable|dumbbell)s\b/g, '$1').split(/\s+/).filter(w => w && !['the', 'with', 'bench'].includes(w)))
/** Cviky, ktoré Hevy volá inak, ale sú to tie isté pohyby. */
const SAME: Record<string, string> = {
  'bench press (dumbbell)': 'flat-db-press', 'incline bench press (dumbbell)': 'incline-db-press', 'incline bench press (barbell)': 'incline-bb-press', 'bench press - close grip (barbell)': 'close-grip-bench', 'shoulder press (dumbbell)': 'seated-db-press',
  'lateral raise (cable)': 'cable-lateral-raise', 'single arm lateral raise (cable)': 'cable-lateral-raise', 'lateral raise (dumbbell)': 'db-lateral-raise', 'rear delt reverse fly (machine)': 'reverse-pec-deck', 'seated cable row - v grip (cable)': 'seated-cable-row',
  'bicep curl (dumbbell)': 'db-curl', 'bicep curl (cable)': 'cable-curl', 'seated incline curl (dumbbell)': 'incline-db-curl', 'triceps rope pushdown': 'triceps-pushdown', 'air bike': 'assault-bike',
}
/** Cviky z Hevy, ktoré appka nemá. Pri vytvorení dostanú vybavenie a svaly, aby sa rátali do mapy. */
export const EXTRA: Record<string, { equipment: Exercise['equipment']; sides: 1 | 2; primary: MuscleId[]; secondary: MuscleId[] }> = {
  '21s bicep curl': { equipment: 'barbell', sides: 1, primary: ['bi'], secondary: ['br', 'fo'] }, 'skullcrusher (dumbbell)': { equipment: 'dumbbell', sides: 2, primary: ['tr'], secondary: [] }, 'chest supported incline row (dumbbell)': { equipment: 'dumbbell', sides: 2, primary: ['mb'], secondary: ['la', 'tm', 'bi', 'br', 'dr'] },
  'crunch': { equipment: 'bodyweight', sides: 1, primary: ['ab'], secondary: [] }, 'decline crunch': { equipment: 'bodyweight', sides: 1, primary: ['ab'], secondary: [] }, 'decline crunch (weighted)': { equipment: 'other', sides: 1, primary: ['ab'], secondary: [] }, 'diamond push up': { equipment: 'bodyweight', sides: 1, primary: ['tr'], secondary: ['ch', 'df'] },
}
export const matchExercise = (name: string, all: Exercise[]) => { const exact = all.find(e => nrm(e.name) === nrm(name)); if (exact) return exact.id; const same = SAME[name.toLowerCase().trim()]; if (same && all.some(e => e.id === same)) return same; const a = words(name), c = all.map(e => { const b = words(e.name), n = [...a].filter(x => b.has(x)).length; const q = new Set([...b, e.equipment]), k = [...a].filter(x => q.has(x)).length; return { e, s: Math.max(n / (a.size + b.size - n), a.size === q.size && k === q.size ? 1 : 0) } }).sort((x, y) => y.s - x.s); return c[0]?.s === 1 && (c[1]?.s ?? 0) < 1 ? c[0].e.id : null }
const rirOf = (rpe: number | null) => rpe === null || rpe < 1 || rpe > 10 ? null : 10 - rpe
export const strengthCsv = (rows: Record<string, string>[], all: Exercise[]): { app: 'Hevy' | 'Strong'; sessions: ImpSession[]; bad: string[] } | null => {
  const k = Object.keys(rows[0] ?? {}), hevy = k.includes('exercise_title') && k.includes('start_time'), strong = k.includes('workout name') && k.includes('exercise name'); if (!hevy && !strong) return null
  const bad: string[] = [], lb = k.includes('weight_lbs') || rows.some(r => /lb/i.test(r['weight unit'] ?? '')), by = new Map<string, ImpSession>(), kgOf = (v: number | null) => v === null ? null : Math.round((lb ? v * .45359237 : v) * 100) / 100
  for (const r of rows) {
    const at = when(hevy ? r.start_time : r.date); if (Number.isNaN(+at)) continue; const title = (hevy ? r.title : r['workout name']) || 'Tréning', id = `${hevy ? 'hevy' : 'strong'}:${hash(at.toISOString() + '|' + title)}`, order = r['set order'] ?? ''; if (strong && /rest|note/i.test(order)) continue
    let s = by.get(id); if (!s) { const e = hevy ? when(r.end_time ?? '') : new Date(+at + (span(r.duration) ?? 3600) * 1000); /* zabudnutý vypnutý tréning: čas nie je známy, radšej nula než 20 hodín v štatistikách */ const open = +e - +at > 5 * 36e5; s = { id, title: title.slice(0, 60), open, started_at: at.toISOString(), ended_at: (open ? at : Number.isNaN(+e) || +e < +at ? new Date(+at + 36e5) : e).toISOString(), note: (r.description ?? r['workout notes'] ?? '').slice(0, 2000), items: [] }; by.set(id, s) }
    const name = hevy ? r.exercise_title : r['exercise name']; if (!name) continue; let it = s.items.at(-1); if (it?.name !== name) { it = { name, exercise_id: matchExercise(name, all), note: (r.exercise_notes ?? r.notes ?? '').slice(0, 500), superset: r.superset_id ?? '', sets: [] }; s.items.push(it) }
    const w = kgOf(cnum(hevy ? r.weight_kg ?? r.weight_lbs : r.weight)), reps = cnum(r.reps), sec = cnum(hevy ? r.duration_seconds : r.seconds), km = cnum(r.distance_km), mi = cnum(r.distance_miles), m = km !== null ? km * 1000 : mi !== null ? mi * 1609.344 : cnum(r.distance), t = (r.set_type ?? order).toLowerCase(); if (!w && !reps && !sec && !m) continue
    if ((w ?? 0) > 500 || (w ?? 0) < 0 || (reps ?? 0) > 1000 || (reps ?? 0) < 0 || (sec ?? 0) > 86400 || (m ?? 0) > 1e6) { bad.push(`${name}, ${at.getDate()}. ${at.getMonth() + 1}. ${at.getFullYear()}: ${w ?? 0} kg × ${reps ?? 0}`); continue }
    it.sets.push({ type: /warm|^w$/.test(t) ? 'warmup' : /drop|^d$/.test(t) ? 'drop' : /fail|^f$/.test(t) ? 'failure' : 'work', weight_kg: w, reps: reps === null ? null : Math.round(reps), rir: rirOf(cnum(r.rpe)), seconds: sec ? Math.round(sec) : null, meters: m ? Math.round(m) : null })
  }
  return { app: hevy ? 'Hevy' : 'Strong', bad, sessions: [...by.values()].map(s => ({ ...s, items: s.items.filter(i => i.sets.length) })).filter(s => s.items.length) }
}
