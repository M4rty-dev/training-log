import { ArrowRight, Play } from 'lucide-react'
import { useLiveQuery } from 'dexie-react-hooks'
import { useMemo, useState } from 'react'
import { MUSCLE_NAME, type MuscleId } from '../data/muscles'
import { db } from '../db/db'
import { historyOf, prescriptionOf, startSession } from '../db/workout'
import { between, loads } from '../logic/analysis'
import { addDays, dur, relDay } from '../logic/dates'
import { num, plural } from '../logic/format'
import { MODES, modeOf } from '../logic/modes'
import { estimate, shorten, usual } from '../logic/prep'
import { advise } from '../logic/training'
import { go, useExercises, useHistory, useSettings } from '../ui/hooks'
import { Page, Seg } from '../ui/kit'
import { targetText } from '../ui/SessionEditor'
import { SPORT } from '../ui/sport'
import { TipCard, useTips } from '../ui/tips'
import { missing } from './Gyms'
import { Ready } from './Recovery'

type T = '0' | '20' | '30' | '45' | '60' | '90'
export const Prep = ({ id }: { id: string }) => {
  const { get } = useExercises(), hist = useHistory(), s = useSettings(), tips = useTips(id), [min, setMin] = useState<T>('0'), [swap, setSwap] = useState<Record<string, string>>({}), tpl = useLiveQuery(() => db.templates.get(id), [id]), plan = useLiveQuery(() => prescriptionOf(id), [id]), gym = useLiveQuery(async () => s.gym_id ? await db.gyms.get(s.gym_id) : undefined, [s.gym_id]), items = useMemo(() => plan?.map(x => swap[x.id] ? { ...x, exercise_id: swap[x.id] } : x), [plan, swap])
  const adv = useLiveQuery(async () => { const o: Record<string, { w: number | null; kind: string; why: string }> = {}; for (const x of (await prescriptionOf(id)).map(y => swap[y.id] ? { ...y, exercise_id: swap[y.id] } : y)) { const e = get(x.exercise_id), h = await historyOf(x.exercise_id), inc = (await db.exercise_prefs.get(x.exercise_id))?.increment_kg ?? e.increment_kg, a = advise(x, h.map(y => y.sets), inc, e.measure); o[x.exercise_id] = { w: a.weight, kind: a.kind, why: a.why } } return o }, [id, get, swap])
  const main = useMemo(() => [...new Set((items ?? []).flatMap(x => get(x.exercise_id).primary))] as MuscleId[], [items, get])
  if (!hist || !tpl || !items || !adv) return null
  const now = new Date(), week = loads(between(hist, addDays(now, -7), addDays(now, 1)), get, s.indirect_pct / 100), short = min === '0' ? items : shorten(items, +min, get), real = usual(id, hist), est = min === '0' && real ? real : estimate(short, get), cut = min !== '0' && JSON.stringify(short) !== JSON.stringify(items), mode = modeOf(s), recent = hist.filter(f => +now - Date.parse(f.session.started_at) < 72 * 36e5)
  const other = recent.filter(f => f.session.sport !== 'strength'), clash = [...new Set(other.flatMap(f => f.session.data?.muscles ?? []))].filter(m => main.includes(m as MuscleId)), fresh = main.filter(m => week[m].last && +now - Date.parse(week[m].last!) < 40 * 36e5)
  const no = missing(gym && !gym.deleted ? gym : undefined), lack = items.filter(x => no.has(get(x.exercise_id).equipment)).map(x => ({ x, alt: get(x.exercise_id).alternatives.filter(a => !no.has(get(a).equipment) && !items.some(y => y.exercise_id === a)) }))
  const start = async () => { await startSession(id, short); go('aktivny') }
  return <Page title={tpl.name} backTo="trening">
    <p className="text-mut">{plural(short.reduce((a, x) => a + x.sets, 0), 'séria', 'série', 'sérií')}, {real && min === '0' ? 'zvyčajne' : 'odhadom'} {dur(est)}{mode !== 'hybrid' ? `. Režim ${MODES[mode].name}: ${MODES[mode].what.toLowerCase()}` : s.volume_pct < 100 ? `. Nábeh objemu ${s.volume_pct} %.` : ''}</p>
    <button className="btn btn-p w-full mb-6" onClick={start}><Play size={20} fill="currentColor" />{cut ? 'Začať skrátený' : 'Začať tréning'}</button>
    {lack.length > 0 && <div className="card mb-6"><h2 className="mb-1">{gym!.name} nemá všetko</h2>{lack.map(({ x, alt }) => <div key={x.id} className="mt-3"><p className="font-semibold">{get(x.exercise_id).name}</p>{alt.length ? <div className="flex flex-wrap gap-2">{alt.slice(0, 3).map(a => <button key={a} className="btn" style={{ minHeight: 44 }} onClick={() => setSwap({ ...swap, [x.id]: a })}>{get(a).name}</button>)}</div> : <p className="text-mut">Náhradu si vyber počas tréningu.</p>}</div>)}</div>}
    <h2 className="mb-2">Koľko máš času?</h2><Seg label="Čas" value={min} onChange={setMin} items={[['0', 'Celý'], ['20', '20'], ['30', '30'], ['45', '45'], ['60', '60'], ['90', '90']]} />
    {min !== '0' && !cut && <p className="text-mut mt-2">Do {min} minút sa zmestí celý.</p>}{cut && <p className="text-mut mt-2">Viackĺbové cviky ostávajú, ubrali sa série a cviky na svaly, ktoré už trénuje niečo iné. Šablóna sa nemení.</p>}
    <div className="list mt-4 mb-6">{items.map(x => { const y = short.find(z => z.id === x.id), e = get(x.exercise_id), a = adv[x.exercise_id]; return <div key={x.id} className="li" style={y ? undefined : { opacity: .55 }}><span className="flex-1 min-w-0"><span className="block font-semibold leading-snug" style={y ? undefined : { textDecoration: 'line-through' }}>{e.name}</span>{y ? <span className="block text-mut text-[.92rem]">{y.sets !== x.sets && <span className="text-gold inline-flex items-center gap-1 mr-1">{x.sets}<ArrowRight size={13} /></span>}{targetText(y, e.measure)}</span> : <span className="text-mut text-[.92rem]">Dnes vynechať</span>}</span>{y && a?.w != null && a.w > 0 && <span className="text-right"><span className={`num text-[1.1rem] ${a.kind === 'up' ? 'text-ok' : ''}`}>{num(a.w)} kg</span>{a.kind === 'up' && <span className="block text-ok text-[.85rem]">viac než minule</span>}</span>}</div> })}</div>
    <Ready />
    {(recent.length > 0 || fresh.length > 0) && <div className="card mb-6"><h2 className="mb-1">Posledné 3 dni</h2>{recent.map(f => <p key={f.session.id} className="text-mut mb-1">{f.session.title === SPORT[f.session.sport] || f.session.sport === 'strength' ? f.session.title : `${f.session.title} (${SPORT[f.session.sport]})`}, {relDay(f.session.started_at)}</p>)}{clash.length > 0 && <p className="mt-2">Z iného športu máš zaťažené aj to, čo dnes trénuješ: {clash.map(m => MUSCLE_NAME[m as MuscleId].toLowerCase()).join(', ')}. Ak cítiš únavu, uber sériu alebo nechaj väčšiu rezervu.</p>}{fresh.length > 0 && <p className="mt-2">Pred menej než dvoma dňami si posilňoval: {fresh.map(m => MUSCLE_NAME[m].toLowerCase()).join(', ')}.</p>}</div>}
    <h2 className="mb-2">Svaly dnes a za 7 dní</h2><div className="list mb-6">{main.map(m => <div key={m} className="li" style={{ minHeight: 48 }}><span className="flex-1">{MUSCLE_NAME[m]}</span><span className="text-mut">+{short.filter(x => get(x.exercise_id).primary.includes(m)).reduce((a, x) => a + x.sets, 0)}</span><span className="num w-20 text-right">{num(week[m].weighted, 1)}</span></div>)}</div>
    {tips && tips.length > 0 && <><h2 className="mb-2">Návrhy</h2>{tips.map(t => <TipCard key={t.id} t={t} />)}</>}
  </Page>
}
