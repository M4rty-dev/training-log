import { Pencil, Trash2, Trophy } from 'lucide-react'
import { useLiveQuery } from 'dexie-react-hooks'
import { useMemo, useState } from 'react'
import { EQUIPMENT, MEASURE } from '../data/exercises'
import { MUSCLE_NAME } from '../data/muscles'
import { db, patch, put, remove } from '../db/db'
import { discardSession } from '../db/workout'
import { clock, dur, fmtDate, isoDay, relDay, weekStart } from '../logic/dates'
import { kg, num, plural } from '../logic/format'
import { records, totals } from '../logic/summary'
import { points } from '../logic/analysis'
import { SET_TYPE, advise, bestOf, isWork } from '../logic/training'
import { Chart } from '../ui/Chart'
import { SportForm, sportLines } from '../ui/SportForm'
import { SPORT } from '../ui/sport'
import { ExerciseForm } from '../ui/ExercisePicker'
import { go, useExercises, useHistory } from '../ui/hooks'
import { Confirm, Empty, Page, Row, Seg } from '../ui/kit'
import { SessionEditor } from '../ui/SessionEditor'
import { SessionRow } from './Home'
import { MoreTab } from './More'
import { MuscleTab } from './Muscles'
import { ActivityFacts } from './Garmin'
import { ShareSheet, StrengthReport, facts } from './Report'

export const Stats = ({ tab }: { tab: string }) => {
  const hist = useHistory(), { get } = useExercises(), t = (['cviky', 'svaly', 'viac'].includes(tab) ? tab : 'historia') as 'historia' | 'svaly' | 'cviky' | 'viac'; if (!hist) return null
  const weeks = new Map<string, typeof hist>(); for (const f of hist) { const k = isoDay(weekStart(new Date(f.session.started_at))); weeks.set(k, [...(weeks.get(k) ?? []), f]) }
  const used = new Map<string, { n: number; at: string }>(); for (const f of hist) for (const i of f.items) { const u = used.get(i.we.exercise_id); used.set(i.we.exercise_id, { n: (u?.n ?? 0) + 1, at: u?.at ?? f.session.started_at }) }
  return <Page title="Štatistiky"><Seg label="Časť" value={t} onChange={v => { location.replace('#/statistiky/' + v) }} items={[['historia', 'História'], ['svaly', 'Svaly'], ['cviky', 'Cviky'], ['viac', 'Viac']]} /><div className="h-5" />
    {t === 'viac' ? <MoreTab /> : t === 'svaly' ? <MuscleTab /> : hist.length === 0 ? <Empty action={<button className="btn btn-p w-full" onClick={() => go('trening')}>Vybrať tréning</button>}>Tu budú tvoje tréningy a výkony. Začni prvým.</Empty>
      : t === 'historia' ? [...weeks].map(([k, a]) => { const s = totals(a, get); return <section key={k} className="mb-6"><h2>Týždeň od {fmtDate(k + 'T12:00')}</h2><p className="text-mut text-[.95rem] mb-2">{plural(s.count, 'tréning', 'tréningy', 'tréningov')}, {dur(s.seconds)}, {plural(s.sets, 'séria', 'série', 'sérií')}, {kg(s.volume)}</p><div className="list">{a.map(f => <SessionRow key={f.session.id} f={f} />)}</div></section> })
        : <div className="list">{[...used].sort((a, b) => b[1].at.localeCompare(a[1].at)).map(([id, u]) => <Row key={id} title={get(id).name} sub={`${plural(u.n, 'tréning', 'tréningy', 'tréningov')}, naposledy ${relDay(u.at)}`} onClick={() => go('cvik/' + id)} />)}</div>}
  </Page>
}
export const ExerciseDetail = ({ id }: { id: string }) => {
  const { get } = useExercises(), e = get(id), hist = useHistory(), [edit, setEdit] = useState(false), [del, setDel] = useState(false), [view, setView] = useState<'index' | 'weight' | 'reps' | 'volume' | 'e1rm'>('weight'), [vr, setVr] = useState<string | null>(null), pref = useLiveQuery(() => db.exercise_prefs.get(id), [id]), tex = useLiveQuery(async () => (await db.template_exercises.toArray()).find(x => x.exercise_id === id && !x.deleted), [id]); if (!hist) return null
  const vars = [...new Set(hist.flatMap(f => f.items.filter(i => i.we.exercise_id === id && i.sets.some(isWork)).map(i => i.we.variant ?? '')))], variant = vr ?? vars[0] ?? '', mine = hist.map(f => ({ f, sets: f.items.filter(i => i.we.exercise_id === id && (i.we.variant ?? '') === variant).flatMap(i => i.sets) })).filter(x => x.sets.some(isWork)), b = bestOf(mine.flatMap(x => x.sets)), lo = e.measure === 'wr' || e.measure === 'bw'
  const pts = points(id, hist, get, variant), adv = mine.length && (lo || e.measure === 'as') ? advise(tex ?? { sets: 3, rep_min: 8, rep_max: 12, target_rir: 2 }, mine.map(x => x.sets), pref?.increment_kg ?? e.increment_kg, e.measure) : null, at = [...b.repsAt].reduce((m, [w, r]) => m.set(r, Math.max(m.get(r) ?? 0, w)), new Map<number, number>())
  const best = ([lo && b.weight ? [`${num(b.weight)} kg`, 'najvyššia váha'] : null, lo && b.e1rm ? [`${num(b.e1rm, 1)} kg`, 'odhad 1RM'] : null, e.measure === 'bw' && b.reps ? [String(b.reps), 'najviac opakovaní'] : null, b.seconds ? [clock(b.seconds), 'najdlhší čas'] : null].filter(Boolean) as [string, string][])
  return <Page title={e.name} backTo="plany/cviky" right={e.custom && <button className="icb" aria-label="Upraviť cvik" onClick={() => setEdit(true)}><Pencil size={20} /></button>}>
    <p className="text-mut">{EQUIPMENT[e.equipment]}. {MEASURE[e.measure]}{e.sides === 2 ? ', váha na jednu stranu' : ''}.</p>
    <div className="flex flex-wrap gap-2 mb-5">{e.primary.map(m => <span key={m} className="rounded-full bg-acc text-on font-semibold px-3.5 py-1.5 text-[.95rem]">{MUSCLE_NAME[m]}</span>)}{e.secondary.map(m => <span key={m} className="rounded-full bg-s2 px-3.5 py-1.5 text-[.95rem]">{MUSCLE_NAME[m]}</span>)}</div>
    {best.length > 0 && <div className="list flex mb-6">{best.map(([v, l], i) => <div key={l} className="flex-1 px-4 py-3" style={{ borderLeft: i ? '1px solid var(--s2)' : 0, borderTop: 0 }}><span className="num block text-[1.45rem] leading-tight">{v}</span><span className="text-mut text-[.9rem]">{l}</span></div>)}</div>}
    {vars.length > 1 && <label className="block mb-5">Stroj alebo vybavenie<select className="field mt-1" value={variant} onChange={x => setVr(x.target.value)}>{vars.map(x => <option key={x} value={x}>{x || 'Bez označenia'}</option>)}</select></label>}
    {adv && <div className="card mb-5"><h2>{adv.weight ? `Nabudúce ${num(adv.weight)} kg` : 'Nabudúce'}</h2><p className="text-mut mt-1">{adv.why}</p></div>}
    {pts.length > 1 && lo && <div className="mb-6"><Seg label="Graf" value={view} onChange={setView} items={[['weight', 'Váha'], ['reps', 'Opak.'], ['volume', 'Objem'], ['e1rm', '1RM']]} /><div className="card mt-2">{pts.filter(p => p[view] !== null).length > 1 ? <Chart unit={view === 'reps' ? '' : 'kg'} fmt={v => num(v, view === 'e1rm' ? 1 : view === 'volume' ? 0 : 2)} data={pts.slice(-40).map(p => ({ label: fmtDate(p.at), v: p[view], sub: view === 'weight' ? `${p.reps} opak.` : view === 'reps' ? `${num(p.weight)} kg` : undefined }))} /> : <p className="text-mut">Odhad sa ráta iba zo sérií do 12 opakovaní.</p>}{view === 'e1rm' && <p className="text-mut text-[.9rem] mt-2">Odhad podľa Epleyho vzorca, nie namerané maximum.</p>}{view === 'reps' && <p className="text-mut text-[.9rem] mt-2">Najviac opakovaní s najťažšou váhou toho dňa.</p>}</div></div>}
    {at.size > 1 && e.measure === 'wr' && <><h2 className="mb-2">Najťažšie na počet opakovaní</h2><div className="flex gap-2 overflow-x-auto mb-6" style={{ scrollbarWidth: 'none' }}>{[...at].sort((x, y) => x[0] - y[0]).map(([r, w]) => <div key={r} className="card text-center flex-none" style={{ minWidth: 84 }}><span className="num block text-[1.15rem]">{num(w)} kg</span><span className="text-mut text-[.88rem]">{r}×</span></div>)}</div></>}
    <label className="block mb-6">Moja poznámka<textarea key={pref?.updated_at ?? 'n'} className="field mt-1" rows={2} maxLength={500} placeholder="Nastavenie sedadla, úchop, na čo si dať pozor" defaultValue={pref?.note ?? ''} onBlur={x => { if (x.target.value !== (pref?.note ?? '')) void put('exercise_prefs', { increment_kg: null, ...pref, id, note: x.target.value }) }} /></label>
    {e.technique && <><h2 className="mb-1">Technika</h2><p>{e.technique}</p></>}{e.mistakes.length > 0 && <><h2 className="mb-1">Na čo si dať pozor</h2><ul className="list-disc pl-5 mb-5">{e.mistakes.map(m => <li key={m}>{m}</li>)}</ul></>}
    {e.alternatives.length > 0 && <><h2 className="mb-2">Náhrady</h2><div className="list mb-6">{e.alternatives.map(a => <Row key={a} title={get(a).name} sub={EQUIPMENT[get(a).equipment]} onClick={() => go('cvik/' + a)} />)}</div></>}
    <h2 className="mb-2">História</h2>{mine.length ? <div className="list">{mine.map(({ f, sets }) => <Row key={f.session.id} title={fmtDate(f.session.started_at)} sub={<span className="num font-normal">{sets.filter(isWork).map(s => lineOf(s, e.measure)).join('   ')}</span>} onClick={() => go('zaznam/' + f.session.id)} />)}</div> : <p className="text-mut">Tento cvik si ešte nezapísal.</p>}
    {e.custom && <button className="btn btn-d w-full mt-6" onClick={() => setDel(true)}><Trash2 size={19} />Odstrániť cvik</button>}
    {edit && <ExerciseForm ex={e} onClose={() => setEdit(false)} />}{del && <Confirm title={`Odstrániť ${e.name}?`} text="Z výberu zmizne, staré tréningy ostanú." yes="Odstrániť" onYes={async () => { await remove('exercises', id); go('plany/cviky') }} onClose={() => setDel(false)} />}
  </Page>
}
const lineOf = (s: { weight_kg: number | null; reps: number | null; rir: number | null; seconds?: number | null; meters?: number | null }, m: string) => m === 't' ? clock(s.seconds ?? 0) : m === 'dt' ? `${num(s.meters)} m za ${clock(s.seconds ?? 0)}` : m === 'wd' ? `${num(s.weight_kg)} kg, ${num(s.meters)} m` : `${s.weight_kg ? num(s.weight_kg) + '×' : ''}${num(s.reps)}${s.rir !== null ? ` @${num(s.rir)}` : ''}`

export const SessionDetail = ({ id, fresh }: { id: string; fresh: boolean }) => {
  const { get } = useExercises(), hist = useHistory(), live = useLiveQuery(() => db.sessions.get(id), [id]), [edit, setEdit] = useState(false), [form, setForm] = useState(false), [share, setShare] = useState(false), act = useLiveQuery(async () => (await db.activities.where('session_id').equals(id).toArray()).find(a => !a.deleted), [id]), [del, setDel] = useState(false), recs = useMemo(() => hist ? records(hist, get).filter(r => r.session_id === id) : [], [hist, get, id])
  const f = hist?.find(x => x.session.id === id); if (!hist || !live) return null; if (!f) return <Page title="Tréning" backTo="statistiky"><p className="text-mut">Tento tréning už neexistuje.</p></Page>
  const s = f.session, strong = f.items.length > 0 || s.sport === 'strength', fs = facts(f, get)
  return <Page title={fresh && !edit ? 'Tréning hotový' : s.title} backTo={fresh ? '' : 'statistiky'} right={<button className="btn btn-t" onClick={() => setEdit(!edit)}>{edit ? 'Hotovo' : 'Upraviť'}</button>}>
    <p className="text-mut">{fresh && !edit ? s.title + ', ' : ''}{s.sport !== 'strength' && s.title !== SPORT[s.sport] ? SPORT[s.sport] + ', ' : ''}{fmtDate(s.started_at)}, {new Date(s.started_at).toLocaleTimeString('sk-SK', { hour: '2-digit', minute: '2-digit' })}</p>
    <div className="list grid grid-cols-3 mb-5">{fs.map(([v, l], i) => <div key={l} className="px-4 py-3" style={{ borderLeft: i % 3 ? '1px solid var(--s2)' : 0, borderTop: i > 2 ? '1px solid var(--s2)' : 0 }}><span className="num block text-[1.2rem] leading-tight">{v}</span><span className="text-mut text-[.88rem]">{l}</span></div>)}</div>
    {!edit && sportLines(s).length > 0 && <div className="list mb-5">{sportLines(s).map(([k, v]) => <div key={k} className="li" style={{ minHeight: 46 }}><span className="text-mut" style={{ minWidth: 110 }}>{k}</span><span className="flex-1 text-right font-semibold">{v}</span></div>)}</div>}{!edit && s.data?.wod && <p className="card whitespace-pre-wrap mb-5">{s.data.wod}</p>}
    {!edit && recs.length > 0 && <div className="list mb-5">{recs.slice(0, 4).map(r => <Row key={r.exercise_id} lead={<Trophy className="text-gold" />} title={get(r.exercise_id).name} sub={`${r.set.weight_kg ? num(r.set.weight_kg) + ' kg × ' : ''}${num(r.set.reps)}, ${r.what}`} />)}{recs.length > 4 && <Row title={`a ďalšie rekordy: ${recs.length - 4}`} sub={recs.slice(4).map(r => get(r.exercise_id).name).join(', ')} />}</div>}
    {edit ? <><label className="block mb-3">Názov<input className="field mt-1" maxLength={60} defaultValue={s.title} onBlur={e => { const v = e.target.value.trim(); if (v) void patch('sessions', id, { title: v }) }} /></label><label className="block mb-5">Poznámka<textarea className="field mt-1" rows={3} maxLength={2000} defaultValue={s.note} onBlur={e => patch('sessions', id, { note: e.target.value })} /></label>{s.sport !== 'strength' && <button className="btn w-full mb-5" onClick={() => setForm(true)}>Upraviť výsledok a podrobnosti</button>}{(strong || s.sport === 'crossfit') && <>{s.sport === 'crossfit' && <h2 className="mb-1">Silová časť</h2>}{s.sport === 'crossfit' && <p className="text-mut">Cviky so sériami, ktoré sa majú rátať do svalov.</p>}<SessionEditor id={id} live={false} startedAt={s.started_at} /></>}<button className="btn btn-d w-full mt-6" onClick={() => setDel(true)}><Trash2 size={19} />Odstrániť tréning</button></>
      : <>{s.note && <p className="whitespace-pre-wrap">{s.note}</p>}{f.items.map(i => { const e = get(i.we.exercise_id); let n = 0; return <section key={i.we.id} className="card mb-3"><h2>{e.name}</h2>{i.we.note && <p className="text-mut mb-1">{i.we.note}</p>}<table className="w-full mt-1"><tbody>{i.sets.filter(x => x.done).map(x => <tr key={x.id}><td className="py-1 w-10 text-mut font-semibold">{SET_TYPE[x.type][0] || ++n}</td><td className="num text-[1.05rem] font-semibold">{lineOf({ ...x, rir: null }, e.measure).replace('×', ' kg × ')}</td><td className="text-mut text-right">{x.rir !== null ? `RIR ${num(x.rir)}` : ''}</td></tr>)}</tbody></table></section> })}{strong && f.items.length > 0 && <StrengthReport f={f} hist={hist} />}{act && <><h2 className="mt-5 mb-2">Z hodiniek</h2><ActivityFacts a={act} /></>}<button className="btn w-full mt-3" onClick={() => setShare(true)}>Zdieľať</button>{fresh && <button className="btn btn-p w-full mt-3" onClick={() => go('')}>Zavrieť</button>}</>}
    {form && <SportForm sport={s.sport} title={s.title} day={new Date(s.started_at)} edit={s} onClose={() => setForm(false)} />}{share && <ShareSheet f={f} hist={hist} extra={sportLines(s)} onClose={() => setShare(false)} />}
    {del && <Confirm title="Odstrániť tréning?" text="Zmizne z histórie, rekordov aj štatistík na všetkých zariadeniach." yes="Odstrániť" onYes={async () => { await discardSession(id); go('statistiky') }} onClose={() => setDel(false)} />}
  </Page>
}
