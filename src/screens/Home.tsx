import { Camera, Check, Flag, Play } from 'lucide-react'
import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import type { Exercise } from '../data/exercises'
import { alive, db } from '../db/db'
import type { PlanDay, TemplateExercise } from '../db/types'
import { startSession } from '../db/workout'
import { DAYS, DAYS_SHORT, addDays, clock, dur, isoDay, relDay, weekStart, weekday } from '../logic/dates'
import { kg, num, plural } from '../logic/format'
import { MODES, applyMode, modeOf } from '../logic/modes'
import { estimate, usual } from '../logic/prep'
import { inWeek, onDay, seconds, totals } from '../logic/summary'
import { MiniBody } from '../ui/BodyMap'
import { go, useExercises, useHistory, useSettings, type Full } from '../ui/hooks'
import { Lead, Metrics, Page, Row, Sec, Skel } from '../ui/kit'
import { Badge, Plate, SPORT, kindOf, sportColor, type Kind } from '../ui/sport'
import { SportForm, outcome } from '../ui/SportForm'
import { TipCard, useTips } from '../ui/tips'
import { useActive } from './Active'
import { inDays, useEvents } from './Goals'
import { usePhotos } from './Photos'
import { Ready } from './Recovery'

export const Dot = ({ sport, off }: { sport: Kind; off?: boolean }) => <Badge sport={sport} off={off} />
/** Čo ťa čaká v šablóne: série, čas a svaly */
export const brief = (id: string, x: TemplateExercise[], hist: Full[], get: (id: string) => Exercise) => { const main = [...new Set(x.flatMap(e => get(e.exercise_id).primary))], real = usual(id, hist); return { main, help: [...new Set(x.flatMap(e => get(e.exercise_id).secondary))].filter(m => !main.includes(m)), sets: x.reduce((a, e) => a + e.sets, 0), min: x.length ? Math.round((real ?? estimate(x, get)) / 300) * 5 : 0, real: !!real } }
export const usePlan = () => useLiveQuery(async () => alive(await db.plan_days.toArray()).sort((a, b) => a.weekday - b.weekday || a.position - b.position))
/** Naplánované je splnené, keď je v ten deň zapísaný rovnaký šport, pri posilňovaní rovnaká šablóna alebo voľný tréning. */
export const isDone = (p: PlanDay, day: Full[]) => day.some(f => f.session.sport === p.sport && (p.sport !== 'strength' || !f.session.template_id || f.session.template_id === p.template_id))
export const start = async (id: string | null) => { await startSession(id); go('aktivny') }
/** Jedno číslo, ktoré o tréningu povie najviac */
export const keyStat = (f: Full, get: (id: string) => Exercise) => { const x = f.session.data ?? {}, v = totals([f], get).volume; return x.result_s ? clock(x.result_s) : outcome(x) ? outcome(x) : v ? kg(v) : x.meters ? `${num(x.meters)} m` : x.floors ? `${num(x.floors)} posch.` : dur(seconds(f)) }

const Week = ({ plan, hist, sel, set }: { plan: PlanDay[]; hist: Full[]; sel: number; set: (n: number) => void }) => {
  const now = new Date(), mon = weekStart(now)
  return <div className="wk" role="group" aria-label="Týždeň">{DAYS_SHORT.map((d, i) => { const items = plan.filter(p => p.weekday === i && p.sport !== 'rest'), day = onDay(hist, addDays(mon, i)), extra = day.filter(f => !items.some(p => isDone(p, [f]))); return <button key={d} className={i === weekday(now) ? 'now' : ''} aria-pressed={sel === i} aria-label={`${DAYS[i]}: ${items.map(p => p.title + (isDone(p, day) ? ' hotové' : '')).join(', ') || 'voľno'}`} onClick={() => set(i)}><span className="pls">{items.map(p => <span key={p.id} className={`pl ${p.optional ? 'op' : ''} ${isDone(p, day) ? 'on' : ''}`} style={{ '--c': sportColor(p.sport) } as React.CSSProperties} />)}{extra.map(f => <span key={f.session.id} className="pl op on" style={{ '--c': sportColor(kindOf(f.session)) } as React.CSSProperties} />)}</span><b>{d}</b><small className="num">{addDays(mon, i).getDate()}</small></button> })}</div>
}
export const Home = () => {
  const { get } = useExercises(), hist = useHistory(), plan = usePlan(), settings = useSettings(), active = useActive(), now = new Date(), [sel, setSel] = useState(weekday(now)), [log, setLog] = useState<[PlanDay, boolean] | null>(null), tips = useTips(), ev = useEvents(), photos = usePhotos()
  const tex = useLiveQuery(async () => alive(await db.template_exercises.toArray()))
  if (!hist || !plan || !tex) return <Skel />
  const wk = inWeek(hist, now), t = totals(wk, get), prev = totals(inWeek(hist, addDays(now, -7)), get), day = addDays(weekStart(now), sel), items = plan.filter(p => p.weekday === sel), done = onDay(hist, day), segs = plan.filter(p => p.sport !== 'rest' && !p.optional).map(p => ({ c: sportColor(p.sport), on: isDone(p, onDay(hist, addDays(weekStart(now), p.weekday))) })), ok = segs.filter(x => x.on).length, today = sel === weekday(now), future = day > now
  const soon = ev?.find(e => e.held_on >= isoDay(now) && +new Date(e.held_on) - +now < 90 * 864e5), pl = photos?.find(p => p.pose !== 'profile' && !p.note.startsWith('wod:'))?.taken_on, photo = settings.photo_weeks && pl && +now - +new Date(pl) >= settings.photo_weeks * 7 * 864e5 ? pl : null
  const open = items.filter(p => !isDone(p, done)), main = open.find(p => !p.optional) ?? open[0] ?? items[0], others = items.filter(p => p !== main), md = main && isDone(main, done), mode = MODES[modeOf(settings)]
  const x = main?.sport === 'strength' && main.template_id ? applyMode(tex.filter(e => e.template_id === main.template_id).sort((a, e) => a.position - e.position), modeOf(settings), settings.volume_pct) : [], i = x.length ? brief(main!.template_id!, x, hist, get) : null, last = main && !i ? hist.find(f => f.session.sport === main.sport) : undefined
  const dayName = `${DAYS[sel]} ${day.getDate()}. ${day.getMonth() + 1}.`
  return <Page title={dayName} tone={main ? sportColor(main.sport) : undefined}>
    <Week plan={plan} hist={hist} sel={sel} set={setSel} />
    <section className="mt-8" aria-label="Tréning dňa">{!main ? <><h2 className="h2x">Voľno</h2><p className="text-mut mt-2">Na tento deň nie je nič naplánované.</p></> : <><div className="flex items-start gap-4"><div className="flex-1 min-w-0"><p className="flex items-center gap-2 font-semibold mb-2" style={{ color: sportColor(main.sport) }}><Badge sport={main.sport} size={26} />{main.title === SPORT[main.sport] ? today ? 'Dnes' : 'V pláne' : SPORT[main.sport]}</p><h2 className="h2x">{main.title}</h2>{main.optional && <p className="text-mut mt-2">{mode.optional ? 'Voliteľné' : `Voliteľné, v režime ${mode.name} vynechaj`}</p>}{main.sport === 'rest' && <p className="text-mut mt-2">Dnes telo dobieha, čo si natrénoval.</p>}{last && <p className="text-mut mt-2">Naposledy {last.session.title}, {keyStat(last, get)}, {relDay(last.session.started_at)}</p>}</div>{i && i.main.length > 0 && <MiniBody main={i.main} help={i.help} width={118} />}</div>
      {i && <div className="mt-5"><Metrics items={[[x.length, plural(x.length, 'cvik', 'cviky', 'cvikov').replace(/^\S+ /, '')], [i.sets, plural(i.sets, 'séria', 'série', 'sérií').replace(/^\S+ /, '')], [i.min, i.real ? 'zvyčajne trvá' : 'odhad trvania', 'min']]} /></div>}
      {md ? <p className="flex items-center gap-2 text-ok font-semibold text-[1.1rem] mt-5"><span className="grid place-items-center rounded-full bg-ok" style={{ width: 28, height: 28, color: '#04240f' }}><Check size={18} strokeWidth={3.5} /></span>Hotové</p> : !future && main.sport !== 'rest' && <div className="flex gap-2.5 mt-6">{i ? <><button className="btn btn-p flex-1" onClick={() => active ? go('aktivny') : start(main.template_id)}><Play size={19} fill="currentColor" />{active ? 'Pokračovať v tréningu' : 'Začať tréning'}</button>{!active && <button className="btn" onClick={() => go('priprava/' + main.template_id)}>Prehľad</button>}</> : <><button className="btn btn-p flex-1" onClick={() => setLog([main, false])}>Zapísať výsledok</button>{main.sport === 'crossfit' && <button className="rnd rnd-2" style={{ width: 54, height: 54 }} aria-label="Vyplniť z fotky tabule" onClick={() => setLog([main, true])}><Camera size={23} /></button>}</>}</div>}</>}
      {others.length > 0 && <div className="list mt-5 border-t border-line">{others.map(p => { const d = isDone(p, done); return <Row key={p.id} lead={<Dot sport={p.sport} off={!d} />} title={p.title} sub={p.optional ? mode.optional ? 'Voliteľné' : 'Voliteľné, dnes radšej vynechaj' : SPORT[p.sport]} right={d ? <Check className="text-ok" size={22} strokeWidth={3} /> : future ? <span /> : <span className="chip">{p.sport === 'strength' ? 'Začať' : 'Zapísať'}</span>} onClick={d || future ? undefined : () => p.sport === 'strength' && p.template_id ? active ? go('aktivny') : go('priprava/' + p.template_id) : setLog([p, false])} /> })}</div>}</section>
    {today && <Ready />}
    {today && tips?.[0] && <div className="mt-8"><TipCard t={tips[0]} /></div>}
    <Sec title="Tento týždeň" more={() => go('statistiky')} moreText="Štatistiky"><div className="flex items-center gap-6"><Plate segs={segs} w={11} className="w-[min(148px,37vw)]"><span className="big block" style={{ fontSize: 'min(46px, 11.5vw)' }}>{ok}<span className="text-mut">/{segs.length}</span></span><span className="text-mut text-[.82rem]">z plánu</span></Plate><div className="flex-1 min-w-0 grid gap-3.5">{([['Čas', dur(t.seconds), prev.seconds ? dur(prev.seconds) : ''], ['Série', String(t.sets), prev.sets ? String(prev.sets) : ''], ['Objem', kg(t.volume), prev.volume ? kg(prev.volume) : '']] as const).map(([k, v, o]) => <div key={k}><span className="big block" style={{ fontSize: 'min(28px, 7.2vw)' }}>{v}</span><span className="text-mut text-[.84rem]">{k}{o && `, minule ${o}`}</span></div>)}</div></div></Sec>
    {(soon || photo) && <div className="group mt-9">{soon && <Row lead={<Lead><Flag size={22} /></Lead>} title={soon.title} sub={soon.goal_s ? `Cieľ pod ${clock(soon.goal_s)}` : soon.place} right={<span className="num">{inDays(soon.held_on)}</span>} onClick={() => go('sutaze')} />}{photo && <Row lead={<Lead><Camera size={22} /></Lead>} title="Čas na progresovú fotku" sub={`Naposledy ${relDay(photo + 'T12:00')}`} onClick={() => go('fotky')} />}</div>}
    {hist.length > 0 && <Sec title="Posledné tréningy" more={() => go('statistiky/historia')}><div className="list">{hist.slice(0, 4).map(f => <SessionRow key={f.session.id} f={f} />)}</div></Sec>}
    {log && <SportForm sport={log[0].sport} title={log[0].title} day={day} scan={log[1]} onClose={() => setLog(null)} />}
  </Page>
}
export const SessionRow = ({ f, date }: { f: Full; date?: boolean }) => { const { get } = useExercises(), t = totals([f], get), key = keyStat(f, get), d = new Date(f.session.started_at); return <Row lead={<Dot sport={kindOf(f.session)} />} title={f.session.title} sub={[date ? `${DAYS_SHORT[weekday(d)]} ${d.getDate()}. ${d.getMonth() + 1}.` : relDay(f.session.started_at), !t.seconds || key === dur(t.seconds) ? '' : dur(t.seconds), t.sets ? plural(t.sets, 'séria', 'série', 'sérií') : ''].filter(Boolean).join(', ')} right={<span className="num text-[1.05rem]">{key}</span>} onClick={() => go('zaznam/' + f.session.id)} /> }
