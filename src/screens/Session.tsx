import { Share, Trash2, Trophy } from 'lucide-react'
import { useLiveQuery } from 'dexie-react-hooks'
import { useMemo, useState } from 'react'
import { db, patch } from '../db/db'
import { boardOf, dropBoard } from '../db/photos'
import { discardSession } from '../db/workout'
import { clock, dur, fmtDate } from '../logic/dates'
import { kg, num } from '../logic/format'
import { records, seconds, totals } from '../logic/summary'
import { SET_TYPE } from '../logic/training'
import { SportForm, outcome, sportLines } from '../ui/SportForm'
import { SessionEditor } from '../ui/SessionEditor'
import { go, useExercises, useHistory } from '../ui/hooks'
import { Confirm, Metrics, Page, Sec, Skel } from '../ui/kit'
import { SPORT, kindOf, sportColor } from '../ui/sport'
import { lineOf } from './Exercise'
import { ActivityFacts } from './Garmin'
import { usePhoto } from './Photos'
import { ShareSheet, StrengthReport, facts } from './Report'

export const SessionDetail = ({ id, fresh }: { id: string; fresh: boolean }) => {
  const { get } = useExercises(), hist = useHistory(), live = useLiveQuery(() => db.sessions.get(id), [id]), [edit, setEdit] = useState(false), [form, setForm] = useState(false), [share, setShare] = useState(false), act = useLiveQuery(async () => (await db.activities.where('session_id').equals(id).toArray()).find(a => !a.deleted), [id]), board = usePhoto(useLiveQuery(async () => (await boardOf(id))?.id, [id])), [del, setDel] = useState(false), recs = useMemo(() => hist ? records(hist, get).filter(r => r.session_id === id) : [], [hist, get, id])
  const f = hist?.find(x => x.session.id === id); if (!hist || !live) return <Skel back />; if (!f) return <Page title="Tréning" backTo="statistiky"><p className="text-mut">Tento tréning už neexistuje.</p></Page>
  const s = f.session, x = s.data ?? {}, strong = f.items.length > 0 || s.sport === 'strength', k = kindOf(s), t = totals([f], get), res = x.result_s ? clock(x.result_s) : outcome(x), hero: [string, string] = strong && t.volume ? [kg(t.volume), 'zdvihnutých celkovo'] : res ? [res, 'výsledok'] : x.meters ? [num(x.meters) + ' m', 'vzdialenosť'] : [dur(seconds(f)), 'trvanie'], fs = facts(f, get).filter(([v]) => v !== hero[0]), lines = sportLines(s).filter(([, v]) => v !== hero[0])
  return <Page title={fresh && !edit ? 'Tréning hotový' : s.title} backTo={fresh ? '' : 'statistiky'} tone={sportColor(k)} right={<>{!edit && <button className="icb" aria-label="Zdieľať" onClick={() => setShare(true)}><Share size={21} /></button>}<button className="btn btn-t" onClick={() => setEdit(!edit)}>{edit ? 'Hotovo' : 'Upraviť'}</button></>} sub={`${fresh && !edit ? s.title + ', ' : ''}${k !== 'strength' && s.title !== SPORT[k] ? SPORT[k] + ', ' : ''}${fmtDate(s.started_at)}, ${new Date(s.started_at).toLocaleTimeString('sk-SK', { hour: '2-digit', minute: '2-digit' })}`}>
    <div className="mb-7"><span className="big block" style={{ fontSize: 'clamp(3rem, 17vw, 4.6rem)' }}>{hero[0]}</span><span className="text-mut">{hero[1]}</span></div>
    <Metrics items={fs.map(([v, l]) => [v, l])} />
    {!edit && recs.length > 0 && <Sec title={<span className="flex items-center gap-2 text-gold"><Trophy size={21} />Osobné rekordy</span>}><div className="list">{recs.map(r => <button key={r.exercise_id} className="li" onClick={() => go('cvik/' + r.exercise_id)}><span className="flex-1 min-w-0"><span className="block font-semibold leading-snug">{get(r.exercise_id).name}</span><span className="block text-mut text-[.9rem]">{r.what}</span></span><span className="big text-gold" style={{ fontSize: 27 }}>{r.set.weight_kg ? <>{num(r.set.weight_kg)}<small>× {num(r.set.reps)}</small></> : num(r.set.reps)}</span></button>)}</div></Sec>}
    {!edit && lines.length > 0 && <div className="list mt-7 border-y border-line">{lines.map(([a, v]) => <div key={a} className="li" style={{ minHeight: 50 }}><span className="text-mut" style={{ minWidth: 110 }}>{a}</span><span className="flex-1 text-right font-semibold">{v}</span></div>)}</div>}
    {!edit && (x.wod || board) && <Sec title="Tabuľa">{board && <img src={board} alt="Fotka tabule" className="w-full rounded-[24px] mb-4" />}{x.wod && <p className="whitespace-pre-wrap text-[1.08rem]">{x.wod}</p>}</Sec>}
    {edit ? <div className="mt-7"><label className="block mb-3">Názov<input className="field mt-1.5" maxLength={60} defaultValue={s.title} onBlur={e => { const v = e.target.value.trim(); if (v) void patch('sessions', id, { title: v }) }} /></label><label className="block mb-5">Poznámka<textarea className="field mt-1.5" rows={3} maxLength={2000} defaultValue={s.note} onBlur={e => patch('sessions', id, { note: e.target.value })} /></label>{s.sport !== 'strength' && <button className="btn w-full mb-5" onClick={() => setForm(true)}>Upraviť výsledok a podrobnosti</button>}{(strong || s.sport === 'crossfit') && <>{s.sport === 'crossfit' && <><h2 className="mb-1">Silová časť</h2><p className="text-mut">Cviky so sériami, ktoré sa majú rátať do svalov.</p></>}<SessionEditor id={id} live={false} startedAt={s.started_at} /></>}<button className="btn btn-d w-full mt-6" onClick={() => setDel(true)}><Trash2 size={19} />Odstrániť tréning</button></div>
      : <>{s.note && <p className="whitespace-pre-wrap mt-6">{s.note}</p>}{strong && f.items.length > 0 && <StrengthReport f={f} hist={hist} />}{f.items.length > 0 && <Sec title="Série"><div className="grid gap-7">{f.items.map(i => { const e = get(i.we.exercise_id); let n = 0; return <section key={i.we.id}><button className="text-left" onClick={() => go('cvik/' + e.id)}><h3>{e.name}</h3></button>{i.we.note && <p className="text-mut mb-1">{i.we.note}</p>}<table className="w-full mt-1"><tbody>{i.sets.filter(q => q.done).map(q => <tr key={q.id} className="border-b border-line"><td className="py-2 w-9 text-mut font-semibold">{SET_TYPE[q.type][0] || ++n}</td><td className="num text-[1.15rem]">{lineOf({ ...q, rir: null }, e.measure).replace('×', ' kg × ')}</td><td className="text-mut text-right">{q.rir !== null ? `RIR ${num(q.rir)}` : ''}</td></tr>)}</tbody></table></section> })}</div></Sec>}{act && <Sec title="Z hodiniek"><ActivityFacts a={act} /></Sec>}{fresh && <button className="btn btn-p w-full mt-8" onClick={() => go('')}>Zavrieť</button>}</>}
    {form && <SportForm sport={s.sport} title={s.title} day={new Date(s.started_at)} edit={s} onClose={() => setForm(false)} />}{share && <ShareSheet f={f} hist={hist} extra={sportLines(s)} onClose={() => setShare(false)} />}
    {del && <Confirm title="Odstrániť tréning?" text="Zmizne z histórie, rekordov aj štatistík na všetkých zariadeniach." yes="Odstrániť" onYes={async () => { await dropBoard(id); await discardSession(id); go('statistiky/historia') }} onClose={() => setDel(false)} />}
  </Page>
}
