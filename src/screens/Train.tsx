import { Camera, Play, Plus } from 'lucide-react'
import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { alive, db } from '../db/db'
import type { SportData } from '../db/types'
import { relDay, weekday } from '../logic/dates'
import { plural } from '../logic/format'
import { applyMode, modeOf } from '../logic/modes'
import { MiniBody } from '../ui/BodyMap'
import { go, useExercises, useHistory, useSettings } from '../ui/hooks'
import { Page, Row, Sec, Skel } from '../ui/kit'
import { Badge, SPORT, type Kind } from '../ui/sport'
import { SportForm } from '../ui/SportForm'
import { useActive } from './Active'
import { brief, start, usePlan } from './Home'

export const useTemplates = () => useLiveQuery(async () => { const x = alive(await db.template_exercises.toArray()); return alive(await db.templates.toArray()).sort((a, b) => a.sort - b.sort).map(t => ({ ...t, items: x.filter(e => e.template_id === t.id).sort((a, b) => a.position - b.position) })) })
const QUICK: Kind[] = ['crossfit', 'stairs', 'fire', 'swim', 'run', 'other']
export const Train = () => {
  const { get } = useExercises(), tpl = useTemplates(), hist = useHistory(), active = useActive(), plan = usePlan(), s = useSettings(), [log, setLog] = useState<[Kind, boolean] | null>(null); if (!tpl || !hist || !plan || active === undefined) return <Skel />
  const isToday = (id: string | null) => !!id && plan.some(p => p.template_id === id && p.weekday === weekday(new Date()))
  return <Page title="Tréning" tone="var(--strength)">
    {active && <button className="btn btn-p w-full mb-6" onClick={() => go('aktivny')}>Pokračovať: {active.title}</button>}
    <div className="list -mt-2">{[...tpl].sort((a, b) => +isToday(b.id) - +isToday(a.id)).map(t => { const last = hist.find(f => f.session.template_id === t.id), now = isToday(t.id), x = applyMode(t.items, modeOf(s), s.volume_pct), i = brief(t.id, x, hist, get), names = t.items.map(e => get(e.exercise_id).name); return <section key={t.id} className="flex items-center gap-4 py-5"><button className="flex-none grid place-items-center rounded-[22px] bg-s1" style={{ width: 92, height: 104 }} aria-label={`Prehľad: ${t.name}`} disabled={!names.length} onClick={() => go('priprava/' + t.id)}>{i.main.length > 0 ? <MiniBody main={i.main} help={i.help} width={76} /> : <Badge sport="strength" off />}</button><button className="flex-1 min-w-0 text-left" disabled={!names.length} onClick={() => go('priprava/' + t.id)}>{now && <span className="block font-semibold text-[.88rem]" style={{ color: 'var(--strength)' }}>Dnes v pláne</span>}<h2 style={{ fontSize: '1.4rem' }}>{t.name}</h2><span className="block text-mut text-[.94rem] leading-snug mt-1">{names.length ? `${plural(names.length, 'cvik', 'cviky', 'cvikov')}, ${plural(i.sets, 'séria', 'série', 'sérií')}, ${i.min} min` : 'Zatiaľ bez cvikov'}</span><span className="block text-mut text-[.88rem] mt-0.5">{last ? `Naposledy ${relDay(last.session.started_at)}` : 'Ešte si ho necvičil'}</span></button>{!active && <button className={`rnd ${now || !plan.some(p => isToday(p.template_id)) ? '' : 'rnd-2'}`} style={{ width: 60, height: 60 }} aria-label={`Začať ${t.name}`} disabled={!names.length} onClick={() => start(t.id)}><Play size={23} fill="currentColor" className="ml-0.5" /></button>}</section> })}{!active && <Row lead={<span className="grid place-items-center rounded-full bg-s2" style={{ width: 42, height: 42 }}><Plus size={21} /></span>} title="Prázdny tréning" sub="Cviky pridáš počas neho" onClick={() => start(null)} />}</div>
    <Sec title="Zapísať iný šport"><div className="grid grid-cols-3 gap-2.5" role="group" aria-label="Zapísať iný šport">{QUICK.map(k => <button key={k} className="grid justify-items-center gap-2 rounded-[22px] bg-s1 pt-4 pb-3 font-semibold text-[.95rem]" onClick={() => setLog([k, false])}><Badge sport={k} size={46} />{SPORT[k]}</button>)}</div><button className="btn w-full mt-3" onClick={() => setLog(['crossfit', true])}><Camera size={20} />WOD z fotky tabule</button></Sec>
    {log && <SportForm sport={log[0] === 'fire' ? 'stairs' : log[0]} title={log[0] === 'fire' ? 'Hasičský tréning' : SPORT[log[0]]} preset={log[0] === 'fire' ? { suit: true } satisfies SportData : undefined} scan={log[1]} day={new Date()} onClose={() => setLog(null)} />}
  </Page>
}
