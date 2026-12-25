import { CalendarDays, Check, Play, Trophy } from 'lucide-react'
import { useLiveQuery } from 'dexie-react-hooks'
import { useMemo, useState } from 'react'
import { alive, db, put, uid } from '../db/db'
import type { PlanDay, Sport } from '../db/types'
import { startSession } from '../db/workout'
import { DAYS, DAYS_SHORT, addDays, clock, dur, fmtDate, isoDay, relDay, weekStart, weekday } from '../logic/dates'
import { kg, num, parseNum, plural } from '../logic/format'
import { inWeek, onDay, records, totals } from '../logic/summary'
import { MODES, applyMode, modeOf } from '../logic/modes'
import { go, useExercises, useHistory, useSettings, type Full } from '../ui/hooks'
import { Page, Row, Sheet } from '../ui/kit'
import { Badge, Plate, SPORT, sportColor } from '../ui/sport'
import { MiniBody } from '../ui/BodyMap'
import { estimate, usual } from '../logic/prep'
import type { TemplateExercise } from '../db/types'
import type { Exercise } from '../data/exercises'
import { SportForm } from '../ui/SportForm'
import { TipCard, useTips } from '../ui/tips'
import { useActive } from './Active'
import { inDays, useEvents } from './Goals'
import { usePhotos } from './Photos'
import { Ready } from './Recovery'

export const Dot = ({ sport, off }: { sport: Sport; off?: boolean }) => <Badge sport={sport} size={38} off={off} />
/** Čo ťa čaká v šablóne: cviky, série, čas a svaly */
export const brief = (id: string, x: TemplateExercise[], hist: Full[], get: (id: string) => Exercise) => { const main = [...new Set(x.flatMap(e => get(e.exercise_id).primary))], real = usual(id, hist); return { main, help: [...new Set(x.flatMap(e => get(e.exercise_id).secondary))].filter(m => !main.includes(m)), sets: x.reduce((a, e) => a + e.sets, 0), time: x.length ? `${real ? '' : 'asi '}${dur(Math.round((real ?? estimate(x, get)) / 300) * 300)}` : '' } }
export const usePlan = () => useLiveQuery(async () => alive(await db.plan_days.toArray()).sort((a, b) => a.weekday - b.weekday || a.position - b.position))
/** Naplánované je splnené, keď je v ten deň zapísaný rovnaký šport, pri posilňovaní rovnaká šablóna alebo voľný tréning. */
export const isDone = (p: PlanDay, day: Full[]) => day.some(f => f.session.sport === p.sport && (p.sport !== 'strength' || !f.session.template_id || f.session.template_id === p.template_id))
export const start = async (id: string | null) => { await startSession(id); go('aktivny') }

const Week = ({ plan, hist, sel, set }: { plan: PlanDay[]; hist: Full[]; sel: number; set: (n: number) => void }) => {
  const now = new Date(), mon = weekStart(now)
  return <div className="wk mb-5" role="group" aria-label="Týždeň">{DAYS_SHORT.map((d, i) => { const items = plan.filter(p => p.weekday === i && p.sport !== 'rest'), day = onDay(hist, addDays(mon, i)), extra = day.filter(f => !items.some(p => isDone(p, [f]))); return <button key={d} className={i === weekday(now) ? 'now' : ''} aria-pressed={sel === i} aria-label={`${DAYS[i]}: ${items.map(p => p.title + (isDone(p, day) ? ' hotové' : '')).join(', ') || 'voľno'}`} onClick={() => set(i)} style={sel === i ? { background: 'color-mix(in srgb, var(--s2) 70%, transparent)' } : undefined}><span className="pls">{items.map(p => <span key={p.id} className={`pl ${p.optional ? 'op' : ''} ${isDone(p, day) ? 'on' : ''}`} style={{ '--c': sportColor(p.sport) } as React.CSSProperties} />)}{extra.map(f => <span key={f.session.id} className="pl op on" style={{ '--c': sportColor(f.session.sport) } as React.CSSProperties} />)}</span><b>{d}</b><small>{addDays(mon, i).getDate()}.</small></button> })}</div>
}
const Weight = ({ last, onClose }: { last: number | null; onClose: () => void }) => { const [v, set] = useState(last === null ? '' : num(last)), n = parseNum(v), ok = n !== null && n >= 30 && n <= 250; const save = async () => { const d = isoDay(new Date()), old = alive(await db.body_measurements.toArray()).find(x => x.kind === 'weight' && x.measured_on === d); await put('body_measurements', { id: old?.id ?? uid(), kind: 'weight', value: n, measured_on: d }); onClose() }; return <Sheet title="Telesná hmotnosť" onClose={onClose} foot={<button className="btn btn-p w-full" disabled={!ok} onClick={save}>Uložiť na dnes</button>}><label>Kilogramy<input className="field mt-1 num text-[1.5rem]" inputMode="decimal" value={v} onChange={e => set(e.target.value)} onFocus={e => e.target.select()} /></label></Sheet> }

export const Home = () => {
  const { get } = useExercises(), hist = useHistory(), plan = usePlan(), settings = useSettings(), active = useActive(), now = new Date(), [sel, setSel] = useState(weekday(now)), [log, setLog] = useState<PlanDay | null>(null), [wOpen, setW] = useState(false), tips = useTips(), ev = useEvents(), photos = usePhotos()
  const tex = useLiveQuery(async () => alive(await db.template_exercises.toArray())), weights = useLiveQuery(async () => alive(await db.body_measurements.toArray()).filter(x => x.kind === 'weight').sort((a, b) => b.measured_on.localeCompare(a.measured_on)))
  const recs = useMemo(() => hist ? records(hist, get).slice(0, 3) : [], [hist, get]); if (!hist || !plan || !tex) return null
  const wk = inWeek(hist, now), t = totals(wk, get), prev = totals(inWeek(hist, addDays(now, -7)), get), day = addDays(weekStart(now), sel), items = plan.filter(p => p.weekday === sel), done = onDay(hist, day), segs = plan.filter(p => p.sport !== 'rest' && !p.optional).map(p => ({ c: sportColor(p.sport), on: isDone(p, onDay(hist, addDays(weekStart(now), p.weekday))) })), ok = segs.filter(x => x.on).length, today = sel === weekday(now), future = day > now
  const soon = ev?.find(e => e.held_on >= isoDay(now) && +new Date(e.held_on) - +now < 60 * 864e5), pl = photos?.find(p => p.pose !== 'profile')?.taken_on, photo = settings.photo_weeks && pl && +now - +new Date(pl) >= settings.photo_weeks * 7 * 864e5 ? pl : null
  const w = weights?.[0], old = weights?.find(x => w && +new Date(w.measured_on) - +new Date(x.measured_on) >= 6 * 864e5)
  return <Page title={today ? `${DAYS[sel]} ${now.getDate()}. ${now.getMonth() + 1}.` : `${DAYS[sel]} ${day.getDate()}. ${day.getMonth() + 1}.`} right={<button className="icb" aria-label="Kalendár" onClick={() => go('kalendar')}><CalendarDays size={24} /></button>}>
    <Week plan={plan} hist={hist} sel={sel} set={setSel} />
    <div className="grid gap-3 mb-6">{items.length === 0 && <div className="card text-mut">Na tento deň nie je nič naplánované.</div>}{items.map(p => { const x = applyMode(tex.filter(e => e.template_id === p.template_id).sort((a, e) => a.position - e.position), modeOf(settings), settings.volume_pct), d = isDone(p, done), i = p.sport === 'strength' && p.template_id ? brief(p.template_id, x, hist, get) : null; if (p.sport === 'rest') return <div key={p.id} className="card flex gap-3.5 items-center"><Badge sport="rest" size={48} /><div><h2>{p.title}</h2><p className="text-mut">Dnes telo dobieha, čo si natrénoval.</p></div></div>
      return <section key={p.id} className="card"><div className="flex gap-3.5 items-center"><Badge sport={p.sport} size={48} off={!d && (future || p.optional)} /><div className="flex-1 min-w-0"><h2>{p.title}</h2><p className="text-mut text-[.95rem] leading-snug mt-0.5">{[p.optional ? MODES[modeOf(settings)].optional ? 'Voliteľné' : `Voliteľné, v režime ${MODES[modeOf(settings)].name} vynechaj` : '', i ? `${plural(x.length, 'cvik', 'cviky', 'cvikov')}, ${plural(i.sets, 'séria', 'série', 'sérií')}, ${i.time}` : p.title === SPORT[p.sport] ? '' : SPORT[p.sport]].filter(Boolean).join(', ')}</p>{d && <span className="flex items-center gap-1.5 text-ok font-semibold mt-0.5"><Check size={18} strokeWidth={3} />Hotové</span>}</div>{i && i.main.length > 0 && <MiniBody main={i.main} help={i.help} width={84} />}</div>
        {!d && !future && (p.sport === 'strength' && p.template_id ? <div className="flex gap-2 mt-4"><button className={`btn flex-1 ${p.optional ? '' : 'btn-p'}`} onClick={() => active ? go('aktivny') : start(p.template_id)}><Play size={20} fill="currentColor" />{active ? 'Pokračovať v tréningu' : 'Začať tréning'}</button> {!active && <button className="btn px-4" onClick={() => go('priprava/' + p.template_id)}>Prehľad</button>}</div> : <button className="btn w-full mt-4" onClick={() => setLog(p)}>Zapísať, že je hotové</button>)}</section> })}</div>
    <section className="card flex items-center gap-4 mb-3" aria-label="Tento týždeň"><Plate segs={segs} w={12} className="w-[min(124px,29vw)]"><span className="num block text-[1.75rem]">{ok}/{segs.length}</span><span className="text-mut text-[.8rem]">z plánu</span></Plate><div className="flex-1 min-w-0">{([['Čas', dur(t.seconds)], ['Série', String(t.sets)], ['Objem', kg(t.volume)]] as const).map(([k, v]) => <div key={k} className="flex items-baseline gap-2 py-[3px]"><span className="text-mut text-[.95rem] flex-1">{k}</span><span className="num text-[clamp(1rem,4.7vw,1.2rem)] whitespace-nowrap">{v}</span></div>)}{prev.count > 0 && <p className="text-mut text-[.86rem] leading-snug mt-1.5 pt-2 border-t border-s2">Minulý týždeň {dur(prev.seconds)}{prev.sets ? `, ${plural(prev.sets, 'séria', 'série', 'sérií')}` : ''}</p>}</div></section>
    {today && <Ready />}{today && tips?.[0] && <TipCard t={tips[0]} />}
    {soon && <div className="list mb-6"><Row title={soon.title} sub={`${inDays(soon.held_on)}${soon.goal_s ? `, cieľ pod ${clock(soon.goal_s)}` : ''}`} onClick={() => go('plany/ciele')} /></div>}{photo && <div className="list mb-6"><Row title="Čas na progresovú fotku" sub={`Naposledy ${relDay(photo + 'T12:00')}`} onClick={() => go('fotky')} /></div>}
    <div className="list mb-6"><Row title={w ? <span className="num text-[1.25rem]">{num(w.value)} kg</span> : 'Telesná hmotnosť'} sub={w ? `${relDay(w.measured_on + 'T12:00')}${old ? `, od ${fmtDate(old.measured_on)} ${w.value - old.value >= 0 ? '+' : ''}${num(w.value - old.value, 1)} kg` : ''}` : 'Zatiaľ nezapísaná'} right={<span className="text-acc font-semibold">Zapísať</span>} onClick={() => setW(true)} /></div>
    {recs.length > 0 && <><h2 className="mb-2">Posledné rekordy</h2><div className="list mb-6">{recs.map((r, i) => <Row key={i} lead={<Trophy className="text-gold flex-none" />} title={get(r.exercise_id).name} sub={`${r.set.weight_kg ? num(r.set.weight_kg) + ' kg × ' : ''}${num(r.set.reps)}, ${r.what}, ${relDay(r.at)}`} onClick={() => go('cvik/' + r.exercise_id)} />)}</div></>}
    {hist.length > 0 && <><h2 className="mb-2">Posledné tréningy</h2><div className="list">{hist.slice(0, 3).map(f => <SessionRow key={f.session.id} f={f} />)}</div></>}
    {log && <SportForm sport={log.sport} title={log.title} day={day} onClose={() => setLog(null)} />}{wOpen && <Weight last={w?.value ?? null} onClose={() => setW(false)} />}
  </Page>
}
export const SessionRow = ({ f }: { f: Full }) => { const { get } = useExercises(), t = totals([f], get); return <Row lead={<Dot sport={f.session.sport} />} title={f.session.title} sub={`${relDay(f.session.started_at)}, ${dur(t.seconds)}${t.sets ? `, ${plural(t.sets, 'séria', 'série', 'sérií')}` : ''}`} onClick={() => go('zaznam/' + f.session.id)} /> }
