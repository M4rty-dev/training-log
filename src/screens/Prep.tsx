import { ArrowRight, Play } from 'lucide-react'
import { useLiveQuery } from 'dexie-react-hooks'
import { useMemo, useState } from 'react'
import { MUSCLE_NAME, type MuscleId } from '../data/muscles'
import { db } from '../db/db'
import { prescriptionOf, startSession } from '../db/workout'
import { between, loads, pastOf } from '../logic/analysis'
import { addDays } from '../logic/dates'
import { num, plural } from '../logic/format'
import { MODES, modeOf } from '../logic/modes'
import { estimate, shorten, usual } from '../logic/prep'
import { advise } from '../logic/training'
import { go, useExercises, useHistory, useSettings } from '../ui/hooks'
import { Metric, Page, Sec, Seg, Skel } from '../ui/kit'
import { MiniBody } from '../ui/BodyMap'
import { SessionRow } from './Home'
import { targetText } from '../ui/SessionEditor'
import { TipCard, useTips } from '../ui/tips'
import { missing } from './Gyms'
import { Ready } from './Recovery'

type T = '0' | '20' | '30' | '45' | '60' | '90'
export const Prep = ({ id }: { id: string }) => {
  const { get } = useExercises(), hist = useHistory(), s = useSettings(), tips = useTips(id), [min, setMin] = useState<T>('0'), [swap, setSwap] = useState<Record<string, string>>({}), tpl = useLiveQuery(() => db.templates.get(id), [id]), plan = useLiveQuery(() => prescriptionOf(id), [id]), gym = useLiveQuery(async () => s.gym_id ? await db.gyms.get(s.gym_id) : undefined, [s.gym_id]), items = useMemo(() => plan?.map(x => swap[x.id] ? { ...x, exercise_id: swap[x.id] } : x), [plan, swap])
  const prefs = useLiveQuery(async () => new Map((await db.exercise_prefs.toArray()).map(p => [p.id, p.increment_kg]))), adv = useMemo(() => hist && items && prefs ? Object.fromEntries(items.map(x => { const e = get(x.exercise_id), a = advise(x, pastOf(hist, x.exercise_id), prefs.get(x.exercise_id) ?? e.increment_kg, e.measure); return [x.exercise_id, { w: a.weight, kind: a.kind }] })) : undefined, [hist, items, prefs, get])
  const main = useMemo(() => [...new Set((items ?? []).flatMap(x => get(x.exercise_id).primary))] as MuscleId[], [items, get])
  if (!hist || !tpl || !items || !adv) return <Skel back />
  const now = new Date(), week = loads(between(hist, addDays(now, -7), addDays(now, 1)), get, s.indirect_pct / 100), short = min === '0' ? items : shorten(items, +min, get), real = usual(id, hist), est = min === '0' && real ? real : estimate(short, get), cut = min !== '0' && JSON.stringify(short) !== JSON.stringify(items), mode = modeOf(s), recent = hist.filter(f => +now - Date.parse(f.session.started_at) < 72 * 36e5)
  const other = recent.filter(f => f.session.sport !== 'strength'), clash = [...new Set(other.flatMap(f => f.session.data?.muscles ?? []))].filter(m => main.includes(m as MuscleId)), fresh = main.filter(m => week[m].last && +now - Date.parse(week[m].last!) < 40 * 36e5)
  const no = missing(gym && !gym.deleted ? gym : undefined), lack = items.filter(x => no.has(get(x.exercise_id).equipment)).map(x => ({ x, alt: get(x.exercise_id).alternatives.filter(a => !no.has(get(a).equipment) && !items.some(y => y.exercise_id === a)) }))
  const start = async () => { await startSession(id, short); go('aktivny') }
  const total = short.reduce((a, x) => a + x.sets, 0), help = [...new Set(items.flatMap(x => get(x.exercise_id).secondary))].filter(m => !main.includes(m))
  return <Page title={tpl.name} backTo="trening" tone="var(--strength)" sub={mode !== 'hybrid' ? `Režim ${MODES[mode].name}: ${MODES[mode].what.toLowerCase()}` : s.volume_pct < 100 ? `Nábeh objemu ${s.volume_pct} %` : undefined}>
    <div className="flex items-center gap-5"><div className="flex-1 grid gap-5"><Metric size={54} v={Math.round(est / 60)} u="min" l={real && min === '0' ? 'zvyčajne' : 'odhad'} /><Metric size={34} v={total} l={plural(total, 'séria', 'série', 'sérií').replace(/^\S+ /, '') + `, ${plural(short.length, 'cvik', 'cviky', 'cvikov')}`} /></div><MiniBody main={main} help={help} width={150} /></div>
    <button className="btn btn-p w-full mt-7" onClick={start}><Play size={20} fill="currentColor" />{cut ? 'Začať skrátený' : 'Začať tréning'}</button>
    {lack.length > 0 && <div className="card mt-6"><h3 className="mb-1">{gym!.name} nemá všetko</h3>{lack.map(({ x, alt }) => <div key={x.id} className="mt-3"><p className="font-semibold mb-2">{get(x.exercise_id).name}</p>{alt.length ? <div className="flex flex-wrap gap-2">{alt.slice(0, 3).map(a => <button key={a} className="chip" onClick={() => setSwap({ ...swap, [x.id]: a })}>{get(a).name}</button>)}</div> : <p className="text-mut">Náhradu si vyber počas tréningu.</p>}</div>)}</div>}
    <Sec title="Koľko máš času?"><Seg label="Čas" value={min} onChange={setMin} items={[['0', 'Celý'], ['20', '20'], ['30', '30'], ['45', '45'], ['60', '60'], ['90', '90']]} />
      {min !== '0' && !cut && <p className="text-mut mt-3">Do {min} minút sa zmestí celý.</p>}{cut && <p className="text-mut mt-3">Viackĺbové cviky ostávajú, ubrali sa série a cviky na svaly, ktoré už trénuje niečo iné. Šablóna sa nemení.</p>}</Sec>
    <Sec title="Cviky"><div className="list">{items.map((x, k) => { const y = short.find(z => z.id === x.id), e = get(x.exercise_id), a = adv[x.exercise_id]; return <button key={x.id} className="li" style={y ? undefined : { opacity: .45 }} onClick={() => go('cvik/' + e.id)}><span className="num text-mut text-center" style={{ width: 20 }}>{k + 1}</span><span className="flex-1 min-w-0"><span className="block font-semibold leading-snug" style={y ? undefined : { textDecoration: 'line-through' }}>{e.name}</span>{y ? <span className="block text-mut text-[.92rem]">{y.sets !== x.sets && <span className="text-gold inline-flex items-center gap-1 mr-1">{x.sets}<ArrowRight size={13} /></span>}{targetText(y, e.measure)}</span> : <span className="text-mut text-[.92rem]">Dnes vynechať</span>}</span>{y && a?.w != null && a.w > 0 && <span className="text-right"><span className="big whitespace-nowrap" style={{ fontSize: 24, color: a.kind === 'up' ? 'var(--ok)' : undefined }}>{num(a.w)}<small>kg</small></span>{a.kind === 'up' && <span className="block text-ok text-[.8rem]">viac ako minule</span>}</span>}</button> })}</div></Sec>
    <Ready />
    {(recent.length > 0 || fresh.length > 0) && <Sec title="Posledné 3 dni"><div className="list">{recent.map(f => <SessionRow key={f.session.id} f={f} />)}</div>{clash.length > 0 && <p className="mt-3">Z iného športu máš zaťažené aj to, čo dnes trénuješ: {clash.map(m => MUSCLE_NAME[m as MuscleId].toLowerCase()).join(', ')}. Ak cítiš únavu, uber sériu alebo nechaj väčšiu rezervu.</p>}{fresh.length > 0 && <p className="mt-3">Pred menej než dvoma dňami si posilňoval: {fresh.map(m => MUSCLE_NAME[m].toLowerCase()).join(', ')}.</p>}</Sec>}
    <Sec title="Svaly dnes a za 7 dní"><div className="list">{main.map(m => <div key={m} className="li" style={{ minHeight: 50 }}><span className="flex-1">{MUSCLE_NAME[m]}</span><span className="text-ok num">+{short.filter(x => get(x.exercise_id).primary.includes(m)).reduce((a, x) => a + x.sets, 0)}</span><span className="num w-16 text-right">{num(week[m].weighted, 1)}</span></div>)}</div></Sec>
    {tips && tips.length > 0 && <Sec title="Návrhy">{tips.map(t => <TipCard key={t.id} t={t} />)}</Sec>}
  </Page>
}
