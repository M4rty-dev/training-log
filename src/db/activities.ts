import type { Activity, Session } from './types'
import { alive, db, patch, put, uid } from './db'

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
/** Z aktivity vyrobí záznam tréningu, aby sa rátal do plánu a histórie. */
export const toSession = async (a: Activity) => { const id = uid(); await put('sessions', { id, template_id: null, sport: a.sport, title: (a.name || 'Aktivita').slice(0, 60), status: 'done', started_at: a.started_at, ended_at: new Date(Date.parse(a.started_at) + a.duration_s * 1000).toISOString(), note: '', gym_id: null, data: { ...(a.distance_m ? { meters: Math.round(a.distance_m) } : {}), ...(a.floors ? { floors: Math.round(a.floors) } : {}), ...(a.ascent_m ? { elevation_m: Math.round(a.ascent_m) } : {}), ...(a.data.pool_m ? { pool_m: a.data.pool_m } : {}) } }); await linkActivity(a.id, id); return id }
/** Uloží aktivity zo súboru. Rovnaké id aj rovnaká aktivita z iného zdroja (čas do 2 minút, dĺžka do 5 %) sa preskočí. */
export const known = async (list: Activity[]) => { const have = await db.activities.toArray(); return new Set(list.filter(x => have.some(y => !y.deleted && (y.id === x.id || (Math.abs(Date.parse(x.started_at) - Date.parse(y.started_at)) < 120_000 && Math.abs(x.duration_s - y.duration_s) <= Math.max(60, y.duration_s * .05))))).map(x => x.id)) }
