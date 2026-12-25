import { CalendarDays, Camera, Dumbbell, Ellipsis, Play, Plus, SlidersHorizontal } from 'lucide-react'
import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { alive, db, put, uid } from '../db/db'
import type { SportData } from '../db/types'
import { DAYS, relDay, weekday } from '../logic/dates'
import { plural } from '../logic/format'
import { MODES, applyMode, modeOf } from '../logic/modes'
import { MiniBody } from '../ui/BodyMap'
import { go, useExercises, useHistory, useSettings } from '../ui/hooks'
import { Lead, Page, Row, Sec, Skel } from '../ui/kit'
import { Badge, SPORT, type Kind } from '../ui/sport'
import { SportForm } from '../ui/SportForm'
import { useActive } from './Active'
import { ModeSheet } from './Goals'
import { brief, start, usePlan } from './Home'

export const useTemplates = () => useLiveQuery(async () => { const x = alive(await db.template_exercises.toArray()); return alive(await db.templates.toArray()).sort((a, b) => a.sort - b.sort).map(t => ({ ...t, items: x.filter(e => e.template_id === t.id).sort((a, b) => a.position - b.position) })) })
const QUICK: Kind[] = ['crossfit', 'stairs', 'fire', 'swim', 'run', 'other']
/** Všetko, čím sa tréning začína: šablóny, iné športy, plán, cviky a režim. */
export const Train = () => {
  const { get, all } = useExercises(), tpl = useTemplates(), hist = useHistory(), active = useActive(), plan = usePlan(), s = useSettings(), [log, setLog] = useState<[Kind, boolean] | null>(null), [mode, setMode] = useState(false); if (!tpl || !hist || !plan || active === undefined) return <Skel />
  const wd = weekday(new Date()), isToday = (id: string) => plan.some(p => p.template_id === id && p.weekday === wd), today = plan.filter(p => p.weekday === wd).map(p => p.title).join(', ')
  const add = async () => { const id = uid(); await put('templates', { id, name: 'Nová šablóna', note: '', sort: (tpl.at(-1)?.sort ?? 0) + 1 }); go('sablona/' + id) }
  return <Page title="Tréning">
    {active ? <button className="btn btn-p w-full" onClick={() => go('aktivny')}><Play size={19} fill="currentColor" />Pokračovať: {active.title}</button> : <button className="btn w-full" onClick={() => start(null)}><Plus size={20} />Prázdny tréning</button>}
    <Sec title="Moje tréningy" right={<button className="icb -my-2 -mr-2" aria-label="Nová šablóna" onClick={add}><Plus size={24} /></button>}><div className="grid gap-3">{[...tpl].sort((a, b) => +isToday(b.id) - +isToday(a.id)).map(t => { const last = hist.find(f => f.session.template_id === t.id), now = isToday(t.id), i = brief(t.id, applyMode(t.items, modeOf(s), s.volume_pct), hist, get), names = t.items.map(e => get(e.exercise_id).name); return <section key={t.id} className="card relative">
      <button className="flex gap-4 w-full text-left" aria-label={`Prehľad: ${t.name}`} onClick={() => go((names.length ? 'priprava/' : 'sablona/') + t.id)}><span className="flex-1 min-w-0"><h3 className="text-[1.2rem] pr-2">{t.name}</h3><span className="block text-mut text-[.9rem] mt-1">{names.length ? `${now ? 'Dnes v pláne' : last ? `Naposledy ${relDay(last.session.started_at)}` : 'Ešte si ho necvičil'}, ${i.min} min` : 'Zatiaľ bez cvikov'}</span><span className="text-mut text-[.9rem] leading-snug mt-2 line-clamp-2">{names.join(', ')}</span></span><span className="flex-none pt-8" style={{ width: 62 }}>{i.main.length > 0 && <MiniBody main={i.main} help={i.help} width={62} />}</span></button>
      <button className="icb absolute top-2 right-2" aria-label={`Upraviť šablónu ${t.name}`} onClick={() => go('sablona/' + t.id)}><Ellipsis size={22} /></button>
      {!active && names.length > 0 && <button className={`btn w-full mt-4 ${now ? 'btn-p' : ''}`} style={{ minHeight: 48 }} aria-label={`Začať ${t.name}`} onClick={() => start(t.id)}>Začať</button>}</section> })}</div></Sec>
    <Sec title="Iný šport"><div className="grid grid-cols-3 gap-2.5" role="group" aria-label="Zapísať iný šport">{QUICK.map(k => <button key={k} className="grid justify-items-center gap-2 rounded-[22px] bg-s1 pt-4 pb-3 font-semibold text-[.95rem]" onClick={() => setLog([k, false])}><Badge sport={k} size={42} />{SPORT[k]}</button>)}</div><button className="btn w-full mt-3" onClick={() => setLog(['crossfit', true])}><Camera size={20} />WOD z fotky tabule</button></Sec>
    <Sec title="Plán a cviky"><div className="group"><Row lead={<Lead><CalendarDays size={22} /></Lead>} title="Týždenný plán" sub={`${DAYS[wd]}: ${today || 'voľno'}`} onClick={() => go('plany/tyzden')} /><Row lead={<Lead><Dumbbell size={22} /></Lead>} title="Cviky" sub={plural(all.length, 'cvik', 'cviky', 'cvikov')} onClick={() => go('plany/cviky')} /><Row lead={<Lead><SlidersHorizontal size={22} /></Lead>} title={`Režim ${MODES[modeOf(s)].name}`} sub={s.volume_pct < 100 ? `Nábeh objemu ${s.volume_pct} %` : MODES[modeOf(s)].what} onClick={() => setMode(true)} /></div></Sec>
    {log && <SportForm sport={log[0] === 'fire' ? 'stairs' : log[0]} title={log[0] === 'fire' ? 'Hasičský tréning' : SPORT[log[0]]} preset={log[0] === 'fire' ? { suit: true } satisfies SportData : undefined} scan={log[1]} day={new Date()} onClose={() => setLog(null)} />}{mode && <ModeSheet onClose={() => setMode(false)} />}
  </Page>
}
