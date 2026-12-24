import { Play, Plus } from 'lucide-react'
import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { alive, db } from '../db/db'
import { plural } from '../logic/format'
import { relDay } from '../logic/dates'
import { go, useExercises, useHistory } from '../ui/hooks'
import { Page, Row } from '../ui/kit'
import { useActive } from './Active'
import { LogSport, start } from './Home'

export const useTemplates = () => useLiveQuery(async () => { const x = alive(await db.template_exercises.toArray()); return alive(await db.templates.toArray()).sort((a, b) => a.sort - b.sort).map(t => ({ ...t, items: x.filter(e => e.template_id === t.id).sort((a, b) => a.position - b.position) })) })
export const Train = () => {
  const { get } = useExercises(), tpl = useTemplates(), hist = useHistory(), active = useActive(), [log, setLog] = useState(false); if (!tpl || !hist || active === undefined) return null
  return <Page title="Tréning">
    {active ? <button className="btn btn-p w-full mb-6" onClick={() => go('aktivny')}>Pokračovať: {active.title}</button> : <div className="grid gap-3 mb-6">{tpl.map(t => { const last = hist.find(f => f.session.template_id === t.id); return <section key={t.id} className="card"><h2>{t.name}</h2><p className="text-mut text-[.95rem] mt-1 mb-4">{t.items.map(e => get(e.exercise_id).name).join(', ') || 'Zatiaľ bez cvikov'}</p><div className="flex gap-3 items-center"><button className="btn btn-p flex-1" disabled={!t.items.length} onClick={() => start(t.id)}><Play size={20} fill="currentColor" />Začať</button><span className="text-mut text-[.92rem] flex-1">{last ? `Naposledy ${relDay(last.session.started_at)}` : plural(t.items.length, 'cvik', 'cviky', 'cvikov')}</span></div></section> })}</div>}
    <div className="list">{!active && <Row lead={<Plus className="text-acc" />} title="Prázdny tréning" sub="Cviky pridáš počas neho" onClick={() => start(null)} />}<Row lead={<Plus className="text-acc" />} title="Zapísať iný šport" sub="CrossFit, schody, plávanie, beh" onClick={() => setLog(true)} /></div>
    {log && <LogSport sport="crossfit" title="CrossFit" day={new Date()} onClose={() => setLog(false)} />}
  </Page>
}
