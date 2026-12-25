import { Play, Plus } from 'lucide-react'
import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { alive, db } from '../db/db'
import { relDay, weekday } from '../logic/dates'
import { go, useExercises, useHistory, useSettings } from '../ui/hooks'
import { Page, Row } from '../ui/kit'
import { MiniBody } from '../ui/BodyMap'
import { applyMode, modeOf } from '../logic/modes'
import { plural } from '../logic/format'
import { useActive } from './Active'
import { SportForm } from '../ui/SportForm'
import { Dot, brief, start, usePlan } from './Home'

export const useTemplates = () => useLiveQuery(async () => { const x = alive(await db.template_exercises.toArray()); return alive(await db.templates.toArray()).sort((a, b) => a.sort - b.sort).map(t => ({ ...t, items: x.filter(e => e.template_id === t.id).sort((a, b) => a.position - b.position) })) })
export const Train = () => {
  const { get } = useExercises(), tpl = useTemplates(), hist = useHistory(), active = useActive(), plan = usePlan(), s = useSettings(), [log, setLog] = useState(false); if (!tpl || !hist || !plan || active === undefined) return null
  const isToday = (id: string | null) => !!id && plan.some(p => p.template_id === id && p.weekday === weekday(new Date()))
  return <Page title="Tréning">
    {active ? <button className="btn btn-p w-full mb-6" onClick={() => go('aktivny')}>Pokračovať: {active.title}</button> : <div className="grid gap-3 mb-6">{[...tpl].sort((a, b) => +isToday(b.id) - +isToday(a.id)).map(t => { const last = hist.find(f => f.session.template_id === t.id), now = isToday(t.id), x = applyMode(t.items, modeOf(s), s.volume_pct), i = brief(t.id, x, hist, get), names = t.items.map(e => get(e.exercise_id).name); return <section key={t.id} className="card"><div className="flex gap-3"><div className="flex-1 min-w-0"><div className="flex items-center gap-3"><Dot sport="strength" off={!now && plan.some(p => isToday(p.template_id))} /><div className="min-w-0"><h2>{t.name}</h2><p className="text-mut text-[.92rem] leading-snug">{names.length ? `${plural(i.sets, 'séria', 'série', 'sérií')}, ${i.time}` : 'Zatiaľ bez cvikov'}</p></div></div><p className="text-[.95rem] leading-snug mt-3">{names.slice(0, 3).join(', ')}{names.length > 3 && <span className="text-mut"> a {plural(names.length - 3, 'ďalší', 'ďalšie', 'ďalších')}</span>}</p><p className="text-mut text-[.9rem] mt-1.5">{[now ? 'Dnes v pláne' : '', last ? `naposledy ${relDay(last.session.started_at)}` : 'ešte si ho necvičil'].filter(Boolean).join(', ').replace(/^./, c => c.toUpperCase())}</p></div>{i.main.length > 0 && <MiniBody main={i.main} help={i.help} width={96} />}</div><div className="flex gap-2 mt-4"><button className={`btn flex-1 ${now || !plan.some(p => isToday(p.template_id)) ? 'btn-p' : ''}`} disabled={!t.items.length} onClick={() => start(t.id)}><Play size={20} fill="currentColor" />Začať</button><button className="btn" disabled={!t.items.length} onClick={() => go('priprava/' + t.id)}>Prehľad</button></div></section> })}</div>}
    <div className="list">{!active && <Row lead={<Plus className="text-acc" />} title="Prázdny tréning" sub="Cviky pridáš počas neho" onClick={() => start(null)} />}<Row lead={<Plus className="text-acc" />} title="Zapísať iný šport" sub="CrossFit, schody, plávanie, beh" onClick={() => setLog(true)} /></div>
    {log && <SportForm sport="crossfit" title="CrossFit" day={new Date()} onClose={() => setLog(false)} />}
  </Page>
}
