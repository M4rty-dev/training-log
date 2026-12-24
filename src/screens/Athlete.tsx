import { useLiveQuery } from 'dexie-react-hooks'
import { useMemo } from 'react'
import { alive, db, patch } from '../db/db'
import { dur } from '../logic/dates'
import { num, plural } from '../logic/format'
import { records, totals } from '../logic/summary'
import { go, useExercises, useHistory, useSettings } from '../ui/hooks'
import { useBody } from './Body'
import { CAT, bestTest, inDays, showTest, useEvents, useTests } from './Goals'
import { usePhoto, usePhotos } from './Photos'

/** Karta športovca. Skóre schopností tu nie je, iba namerané výsledky. */
export const Athlete = () => {
  const hist = useHistory(), { get } = useExercises(), body = useBody(), photos = usePhotos(), ev = useEvents(), tests = useTests(), s = useSettings(), days = useLiveQuery(async () => alive(await db.watch_days.orderBy('id').toArray())), goals = useLiveQuery(async () => alive(await db.goals.toArray()).filter(g => !g.done_on)), pic = usePhoto(photos?.find(p => p.pose === 'profile')?.id), recs = useMemo(() => hist ? records(hist, get).length : 0, [hist, get]); if (!hist || !body || !ev || !tests || !days) return null
  const last = (k: string) => body.filter(b => b.kind === k).at(-1)?.value, vo = [...days].reverse().find(d => d.vo2max !== null)?.vo2max, rhr = [...days].reverse().find(d => d.resting_hr !== null)?.resting_hr, t = totals(hist, get), next = ev.find(e => +new Date(e.held_on + 'T23:59') >= Date.now()), f = ([[t.count, plural(t.count, 'tréning', 'tréningy', 'tréningov').replace(/^\S+ /, '')], [dur(t.seconds), 'spolu'], [recs, plural(recs, 'rekord', 'rekordy', 'rekordov').replace(/^\S+ /, '')], last('height') && [num(last('height')) + ' cm', 'výška'], last('weight') && [num(last('weight')) + ' kg', 'hmotnosť'], vo && [num(vo), 'VO2max'], rhr && [rhr, 'pokojový tep']].filter(Boolean) as [string | number, string][]), res = tests.map(x => ({ t: x.t, b: bestTest(x.t, x.r) })).filter(x => x.b)
  return <section className="card mb-5"><div className="flex items-center gap-4"><button className="flex-none overflow-hidden rounded-2xl bg-s2 grid place-items-center text-mut text-[.85rem]" style={{ width: 76, height: 76 }} aria-label="Profilová fotka" onClick={() => go('fotky')}>{pic ? <img src={pic} alt="" className="w-full h-full object-cover" /> : 'Fotka'}</button><label className="flex-1 min-w-0"><span className="text-mut text-[.9rem]">Zameranie</span><textarea key={s.focus} className="w-full bg-transparent font-semibold resize-none leading-snug" rows={2} maxLength={120} defaultValue={s.focus} onBlur={e => { if (e.target.value !== s.focus) void patch('user_settings', 'me', { focus: e.target.value.replace(/\n/g, ' ') }) }} /></label></div>
    <div className="grid grid-cols-3 gap-y-3 mt-4">{f.map(([v, l]) => <div key={l}><span className="num block text-[1.15rem] leading-tight">{v}</span><span className="text-mut text-[.88rem]">{l}</span></div>)}</div>{next && <button className="text-left mt-4 block" onClick={() => go('plany/ciele')}><span className="text-mut">Najbližšie: </span><b>{next.title}</b> {inDays(next.held_on)}</button>}{goals && goals.length > 0 && <p className="mt-2"><span className="text-mut">Ciele: </span>{goals.slice(0, 3).map(g => g.title).join(', ')}</p>}
    {res.length > 0 && <div className="mt-4">{res.slice(0, 8).map(x => <button key={x.t.id} className="flex w-full text-left py-1.5" onClick={() => go('test/' + x.t.id)}><span className="flex-1">{x.t.name}<span className="text-mut text-[.88rem]">, {CAT[x.t.category].toLowerCase()}</span></span><span className="num">{showTest(x.b!.value, x.t.unit)}</span></button>)}</div>}</section>
}
