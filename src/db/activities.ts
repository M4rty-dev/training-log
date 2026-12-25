import type { Activity, Session } from './types'
import { isoDay } from '../logic/dates'
import { alive, db, patch, put } from './db'

/** Hodinky spustíš o pár minút skôr alebo neskôr než appku, preto stačí prekryv aspoň tretiny kratšieho z nich. */
export const overlaps = (a: Pick<Activity, 'started_at' | 'duration_s'>, s: Pick<Session, 'started_at' | 'ended_at'>) => { if (!s.ended_at) return false; const a0 = Date.parse(a.started_at), a1 = a0 + a.duration_s * 1000, s0 = Date.parse(s.started_at), s1 = Date.parse(s.ended_at), o = Math.min(a1, s1) - Math.max(a0, s0), min = Math.min(a1 - a0, s1 - s0); return min > 0 && o / min >= 1 / 3 }
const fits = (a: Activity['sport'], s: Session['sport']) => a === s || a === 'other' || s === 'other' || (['strength', 'crossfit'].includes(a) && ['strength', 'crossfit'].includes(s))

/** Jeden tréning môže mať iba jednu aktivitu. Pri novom prepojení sa staré zruší. */
export const linkActivity = async (id: string, session_id: string | null) => { if (session_id) for (const x of alive(await db.activities.where('session_id').equals(session_id).toArray())) if (x.id !== id) await patch('activities', x.id, { session_id: null }); await patch('activities', id, { session_id }) }
/** Spáruje podľa času a športu, ale iba keď je to jednoznačné. Zrušené ručne sa už samo nespáruje. */
export const autoLink = async () => {
  const a = alive(await db.activities.toArray()).filter(x => !x.session_id && !x.hidden), taken = new Set(alive(await db.activities.toArray()).map(x => x.session_id)), skip = new Set(((await db.meta.get('unlinked'))?.value as string[]) ?? []), s = alive(await db.sessions.where('status').equals('done').toArray()).filter(x => !taken.has(x.id)); let n = 0
  for (const x of a) { if (skip.has(x.id)) continue; const m = s.filter(y => fits(x.sport, y.sport) && overlaps(x, y)); if (m.length === 1 && a.filter(z => fits(z.sport, m[0].sport) && overlaps(z, m[0])).length === 1) { await linkActivity(x.id, m[0].id); n++ } }
  return n
}
export const unlink = async (id: string) => { const old = ((await db.meta.get('unlinked'))?.value as string[]) ?? []; await db.meta.put({ key: 'unlinked', value: [...old, id].slice(-500) }); await linkActivity(id, null) }
const PLAIN = ['meters', 'floors', 'elevation_m', 'pool_m'], NAME: Partial<Record<Activity['sport'], string>> = { crossfit: 'CrossFit', stairs: 'Schody', swim: 'Plávanie', run: 'Beh', bike: 'Bicykel', walk: 'Chôdza' }, WORD: Record<string, string> = { Running: 'Beh', Walking: 'Chôdza', Hiking: 'Túra', Cycling: 'Bicykel', Rowing: 'Veslovanie', Swimming: 'Plávanie' }
/** Garmin pomenúva "Cardio" alebo "Bratislava Running". Vlastný názov z hodiniek ostane. */
export const titleOf = (a: Pick<Activity, 'name' | 'sport'>) => { if (NAME[a.sport] && /^(cardio|floor climb.*|stair.*|)$/i.test(a.name)) return NAME[a.sport]!; const m = a.name.match(/^(.*?)\s*(Running|Walking|Hiking|Cycling|Rowing|Swimming)$/); return (m ? [WORD[m[2]], m[1]].filter(Boolean).join(', ') : a.name || NAME[a.sport] || 'Aktivita').slice(0, 60) }
/** Z aktivity vyrobí záznam tréningu, aby sa rátal do plánu a histórie. Id je z aktivity, preto ho dve zariadenia nevytvoria dvakrát. */
export const toSession = async (a: Activity) => { const id = 'act:' + a.id; await put('sessions', { id, template_id: null, sport: a.sport, title: titleOf(a), status: 'done', started_at: a.started_at, ended_at: new Date(Date.parse(a.started_at) + a.duration_s * 1000).toISOString(), note: '', gym_id: null, data: { ...(a.distance_m ? { meters: Math.round(a.distance_m) } : {}), ...(a.floors ? { floors: Math.round(a.floors) } : {}), ...(a.ascent_m ? { elevation_m: Math.round(a.ascent_m) } : {}), ...(a.data.pool_m ? { pool_m: a.data.pool_m } : {}) } }); await linkActivity(a.id, id); return id }
/** Záznam z hodiniek, do ktorého si ešte nič nedopísal */
export const untouched = (s: Session) => s.id.startsWith('act:') && !s.deleted && !s.note && Object.keys(s.data ?? {}).every(k => PLAIN.includes(k))

const day = (t: string) => isoDay(new Date(t))
/** Čo sa dá zapísať ako tréning: nie posilňovanie (to zapisuješ po sériách), nie kratšie než 10 minút a nie to, čo si zmazal alebo odpojil. */
export const loggable = async () => { const skip = new Set(((await db.meta.get('unlinked'))?.value as string[]) ?? []), a = alive(await db.activities.toArray()).filter(x => !x.session_id && !x.hidden && x.sport !== 'strength' && x.duration_s >= 600 && !skip.has(x.id)), old = await db.sessions.bulkGet(a.map(x => 'act:' + x.id)); return a.filter((_, i) => !old[i]) }
/** Zapíše aktivity ako tréningy. Keď si v ten deň rovnaký šport zapísal ručne, iba ho prepojí. Pri nejasnosti nerobí nič. */
export const logActivities = async (list: Activity[]) => {
  const all = alive(await db.sessions.toArray()), taken = new Set(alive(await db.activities.toArray()).map(x => x.session_id)); let n = 0
  for (const a of list) {
    if (all.some(s => s.status === 'active' && Date.parse(s.started_at) < Date.parse(a.started_at) + a.duration_s * 1000 && Date.parse(s.started_at) > Date.parse(a.started_at) - 36e5)) continue
    const mine = all.filter(s => s.status === 'done' && s.sport === a.sport && day(s.started_at) === day(a.started_at) && !taken.has(s.id)), rival = list.filter(x => x.sport === a.sport && day(x.started_at) === day(a.started_at)).length
    if (mine.length === 1 && rival === 1) { await linkActivity(a.id, mine[0].id); taken.add(mine[0].id) } else if (!mine.length) { await toSession(a); n++ }
  }
  return n
}
/** Nové aktivity z posledných dvoch týždňov samé, staršie iba na požiadanie v Garmine. */
export const autoLog = async () => {
  if (!(await db.meta.get('cardio'))) { for (const a of alive(await db.activities.toArray())) if (a.sport === 'other' && a.data?.type === 'indoor_cardio' && /cardio/i.test(a.name)) await patch('activities', a.id, { sport: 'crossfit' }); await db.meta.put({ key: 'cardio', value: true }) }
  return logActivities((await loggable()).filter(a => Date.now() - Date.parse(a.started_at) < 14 * 864e5))
}
/** Uloží aktivity zo súboru. Rovnaké id aj rovnaká aktivita z iného zdroja (čas do 2 minút, dĺžka do 5 %) sa preskočí. */
export const known = async (list: Activity[]) => { const have = await db.activities.toArray(); return new Set(list.filter(x => have.some(y => !y.deleted && (y.id === x.id || (Math.abs(Date.parse(x.started_at) - Date.parse(y.started_at)) < 120_000 && Math.abs(x.duration_s - y.duration_s) <= Math.max(60, y.duration_s * .05))))).map(x => x.id)) }
