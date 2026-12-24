import { Check, Play, Trophy } from 'lucide-react'
import { useLiveQuery } from 'dexie-react-hooks'
import { useMemo, useState } from 'react'
import { alive, db, put, uid } from '../db/db'
import type { PlanDay, Sport } from '../db/types'
import { logSport, startSession } from '../db/workout'
import { DAYS, DAYS_SHORT, addDays, dur, fmtDate, isoDay, relDay, weekStart, weekday } from '../logic/dates'
import { kg, num, parseNum, plural } from '../logic/format'
import { inWeek, onDay, records, totals } from '../logic/summary'
import { rampSets } from '../logic/training'
import { go, useExercises, useHistory, useSettings, type Full } from '../ui/hooks'
import { Page, Row, Sheet, Stepper } from '../ui/kit'
import { SPORT, sportColor } from '../ui/sport'
import { useActive } from './Active'

export const Dot = ({ sport }: { sport: Sport }) => <span className="flex-none rounded-[4px]" style={{ width: 11, height: 34, background: sportColor(sport) }} aria-hidden />
export const usePlan = () => useLiveQuery(async () => alive(await db.plan_days.toArray()).sort((a, b) => a.weekday - b.weekday || a.position - b.position))
/** Naplánované je splnené, keď je v ten deň zapísaný rovnaký šport, pri posilňovaní rovnaká šablóna alebo voľný tréning. */
export const isDone = (p: PlanDay, day: Full[]) => day.some(f => f.session.sport === p.sport && (p.sport !== 'strength' || !f.session.template_id || f.session.template_id === p.template_id))
export const start = async (id: string | null) => { await startSession(id); go('aktivny') }

const Week = ({ plan, hist, sel, set }: { plan: PlanDay[]; hist: Full[]; sel: number; set: (n: number) => void }) => {
  const now = new Date(), mon = weekStart(now)
  return <div className="wk mb-5" role="group" aria-label="Týždeň">{DAYS_SHORT.map((d, i) => { const items = plan.filter(p => p.weekday === i && p.sport !== 'rest'), day = onDay(hist, addDays(mon, i)), extra = day.filter(f => !items.some(p => isDone(p, [f]))); return <button key={d} className={i === weekday(now) ? 'now' : ''} aria-pressed={sel === i} aria-label={`${DAYS[i]}: ${items.map(p => p.title + (isDone(p, day) ? ' hotové' : '')).join(', ') || 'voľno'}`} onClick={() => set(i)} style={sel === i ? { background: 'color-mix(in srgb, var(--s2) 70%, transparent)' } : undefined}><span className="pls">{items.map(p => <span key={p.id} className={`pl ${p.optional ? 'op' : ''} ${isDone(p, day) ? 'on' : ''}`} style={{ '--c': sportColor(p.sport) } as React.CSSProperties} />)}{extra.map(f => <span key={f.session.id} className="pl op on" style={{ '--c': sportColor(f.session.sport) } as React.CSSProperties} />)}</span><b>{d}</b></button> })}</div>
}
export const LogSport = ({ sport, title, day, onClose }: { sport: Sport; title: string; day: Date; onClose: () => void }) => {
  const [m, setM] = useState(60), [s, setS] = useState(sport), [t, setT] = useState(title), [note, setNote] = useState(''), [d, setD] = useState(isoDay(day)), today = isoDay(new Date())
  const save = async () => { const end = d === today ? new Date() : new Date(d + 'T18:00:00'); await logSport(s, t.trim() || SPORT[s], m, end, note); onClose() }
  return <Sheet title="Zapísať tréning" onClose={onClose} foot={<button className="btn btn-p w-full" onClick={save}>Uložiť</button>}><label className="block mb-3">Šport<select className="field mt-1" value={s} onChange={e => { const v = e.target.value as Sport; if (t === SPORT[s] || t === title) setT(SPORT[v]); setS(v) }}>{(Object.keys(SPORT) as Sport[]).filter(k => k !== 'rest' && k !== 'strength').map(k => <option key={k} value={k}>{SPORT[k]}</option>)}</select></label><label className="block mb-3">Názov<input className="field mt-1" maxLength={60} value={t} onChange={e => setT(e.target.value)} /></label><label className="block mb-3">Deň<input className="field mt-1" type="date" max={today} value={d} onChange={e => e.target.value && setD(e.target.value)} /></label><Stepper label="Trvanie" value={m} step={5} min={5} max={600} set={setM} fmt={v => v + ' min'} /><label className="block mt-3">Poznámka<textarea className="field mt-1" rows={3} maxLength={2000} placeholder="Čo si robil, výsledok, pocit" value={note} onChange={e => setNote(e.target.value)} /></label><p className="text-mut text-[.92rem] mt-3 mb-0">Podrobný zápis WOD-ov a schodov príde v ďalšej etape. Tento záznam sa vtedy bude dať doplniť.</p></Sheet>
}
const Weight = ({ last, onClose }: { last: number | null; onClose: () => void }) => { const [v, set] = useState(last === null ? '' : num(last)), n = parseNum(v), ok = n !== null && n >= 30 && n <= 250; const save = async () => { const d = isoDay(new Date()), old = alive(await db.body_measurements.toArray()).find(x => x.kind === 'weight' && x.measured_on === d); await put('body_measurements', { id: old?.id ?? uid(), kind: 'weight', value: n, measured_on: d }); onClose() }; return <Sheet title="Telesná hmotnosť" onClose={onClose} foot={<button className="btn btn-p w-full" disabled={!ok} onClick={save}>Uložiť na dnes</button>}><label>Kilogramy<input className="field mt-1 num text-[1.5rem]" inputMode="decimal" value={v} onChange={e => set(e.target.value)} onFocus={e => e.target.select()} /></label></Sheet> }

export const Home = () => {
  const { get } = useExercises(), hist = useHistory(), plan = usePlan(), settings = useSettings(), active = useActive(), now = new Date(), [sel, setSel] = useState(weekday(now)), [log, setLog] = useState<PlanDay | null>(null), [wOpen, setW] = useState(false)
  const tex = useLiveQuery(async () => alive(await db.template_exercises.toArray())), weights = useLiveQuery(async () => alive(await db.body_measurements.toArray()).filter(x => x.kind === 'weight').sort((a, b) => b.measured_on.localeCompare(a.measured_on)))
  const recs = useMemo(() => hist ? records(hist, get).slice(0, 3) : [], [hist, get]); if (!hist || !plan || !tex) return null
  const wk = inWeek(hist, now), t = totals(wk, get), day = addDays(weekStart(now), sel), items = plan.filter(p => p.weekday === sel), done = onDay(hist, day), must = plan.filter(p => p.sport !== 'rest' && !p.optional), ok = must.filter(p => isDone(p, onDay(hist, addDays(weekStart(now), p.weekday)))).length, today = sel === weekday(now), future = day > now
  const w = weights?.[0], old = weights?.find(x => w && +new Date(w.measured_on) - +new Date(x.measured_on) >= 6 * 864e5)
  return <Page title={today ? `${DAYS[sel]} ${now.getDate()}. ${now.getMonth() + 1}.` : `${DAYS[sel]} ${day.getDate()}. ${day.getMonth() + 1}.`}>
    <Week plan={plan} hist={hist} sel={sel} set={setSel} />
    <div className="grid gap-3 mb-6">{items.length === 0 && <div className="card text-mut">Na tento deň nie je nič naplánované.</div>}{items.map(p => { const x = tex.filter(e => e.template_id === p.template_id), d = isDone(p, done), sets = x.reduce((a, e) => a + rampSets(e.sets, settings.volume_pct), 0); if (p.sport === 'rest') return <div key={p.id} className="card"><h2>{p.title}</h2><p className="text-mut mb-0 mt-1">Dnes telo dobieha, čo si natrénoval.</p></div>
      return <section key={p.id} className="card"><div className="flex gap-3 items-center"><Dot sport={p.sport} /><div className="flex-1 min-w-0"><h2>{p.title}</h2><p className="text-mut mb-0 text-[.95rem]">{[p.optional ? 'Voliteľné' : '', p.sport === 'strength' ? `${plural(x.length, 'cvik', 'cviky', 'cvikov')}, ${plural(sets, 'séria', 'série', 'sérií')}` : p.title === SPORT[p.sport] ? '' : SPORT[p.sport]].filter(Boolean).join(', ')}</p></div>{d && <span className="flex items-center gap-1.5 text-ok font-semibold"><Check size={20} strokeWidth={3} />Hotové</span>}</div>
        {!d && !future && (p.sport === 'strength' && p.template_id ? <button className={`btn w-full mt-4 ${p.optional ? '' : 'btn-p'}`} onClick={() => active ? go('aktivny') : start(p.template_id)}><Play size={20} fill="currentColor" />{active ? 'Pokračovať v tréningu' : 'Začať tréning'}</button> : <button className="btn w-full mt-4" onClick={() => setLog(p)}>Zapísať, že je hotové</button>)}</section> })}</div>
    <h2 className="mb-2">Tento týždeň</h2><div className="list grid grid-cols-2 mb-6" style={{ gridAutoRows: '1fr' }}>{[[`${ok} z ${must.length}`, 'z povinného plánu'], [dur(t.seconds), 'čas tréningu'], [String(t.sets), 'pracovných sérií'], [kg(t.volume), 'objem posilňovania']].map(([a, b], i) => <div key={b} className="px-4 py-3" style={{ borderTop: i > 1 ? '1px solid var(--s2)' : 0, borderLeft: i % 2 ? '1px solid var(--s2)' : 0 }}><span className="num block text-[1.45rem] leading-tight">{a}</span><span className="text-mut text-[.9rem]">{b}</span></div>)}</div>
    <div className="list mb-6"><Row title={w ? <span className="num text-[1.25rem]">{num(w.value)} kg</span> : 'Telesná hmotnosť'} sub={w ? `${relDay(w.measured_on + 'T12:00')}${old ? `, od ${fmtDate(old.measured_on)} ${w.value - old.value >= 0 ? '+' : ''}${num(w.value - old.value, 1)} kg` : ''}` : 'Zatiaľ nezapísaná'} right={<span className="text-acc font-semibold">Zapísať</span>} onClick={() => setW(true)} /></div>
    {recs.length > 0 && <><h2 className="mb-2">Posledné rekordy</h2><div className="list mb-6">{recs.map((r, i) => <Row key={i} lead={<Trophy className="text-gold flex-none" />} title={get(r.exercise_id).name} sub={`${r.set.weight_kg ? num(r.set.weight_kg) + ' kg × ' : ''}${num(r.set.reps)}, ${r.what}, ${relDay(r.at)}`} onClick={() => go('cvik/' + r.exercise_id)} />)}</div></>}
    {hist.length > 0 && <><h2 className="mb-2">Posledné tréningy</h2><div className="list">{hist.slice(0, 3).map(f => <SessionRow key={f.session.id} f={f} />)}</div></>}
    {log && <LogSport sport={log.sport} title={log.title} day={day} onClose={() => setLog(null)} />}{wOpen && <Weight last={w?.value ?? null} onClose={() => setW(false)} />}
  </Page>
}
export const SessionRow = ({ f }: { f: Full }) => { const { get } = useExercises(), t = totals([f], get); return <Row lead={<Dot sport={f.session.sport} />} title={f.session.title} sub={`${relDay(f.session.started_at)}, ${dur(t.seconds)}${t.sets ? `, ${plural(t.sets, 'séria', 'série', 'sérií')}` : ''}`} onClick={() => go('zaznam/' + f.session.id)} /> }
