import { Pencil, Trash2 } from 'lucide-react'
import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { EQUIPMENT, MEASURE } from '../data/exercises'
import { MUSCLE_NAME } from '../data/muscles'
import { db, put, remove } from '../db/db'
import { points } from '../logic/analysis'
import { clock, fmtDate, relDay } from '../logic/dates'
import { num } from '../logic/format'
import { advise, bestOf, isWork } from '../logic/training'
import { BodyMap } from '../ui/BodyMap'
import { Chart } from '../ui/Chart'
import { ExerciseForm } from '../ui/ExercisePicker'
import { Move, hasMove } from '../ui/Move'
import { go, useExercises, useHistory } from '../ui/hooks'
import { Confirm, Metrics, Page, Row, Sec, Seg, Skel } from '../ui/kit'

export const lineOf = (s: { weight_kg: number | null; reps: number | null; rir: number | null; seconds?: number | null; meters?: number | null }, m: string) => m === 't' ? clock(s.seconds ?? 0) : m === 'dt' ? `${num(s.meters)} m za ${clock(s.seconds ?? 0)}` : m === 'wd' ? `${num(s.weight_kg)} kg, ${num(s.meters)} m` : `${s.weight_kg ? num(s.weight_kg) + '×' : ''}${num(s.reps)}${s.rir !== null ? ` @${num(s.rir)}` : ''}`
const lvl = (e: { primary: string[]; secondary: string[] }) => ({ ...Object.fromEntries(e.secondary.map(m => [m, .3])), ...Object.fromEntries(e.primary.map(m => [m, 1])) })
type View = 'weight' | 'reps' | 'volume' | 'e1rm'
export const ExerciseDetail = ({ id }: { id: string }) => {
  const { get } = useExercises(), e = get(id), hist = useHistory(), [edit, setEdit] = useState(false), [del, setDel] = useState(false), [view, setView] = useState<View>('weight'), [vr, setVr] = useState<string | null>(null), pref = useLiveQuery(() => db.exercise_prefs.get(id), [id]), tex = useLiveQuery(async () => (await db.template_exercises.toArray()).find(x => x.exercise_id === id && !x.deleted), [id]); if (!hist) return <Skel back />
  const vars = [...new Set(hist.flatMap(f => f.items.filter(i => i.we.exercise_id === id && i.sets.some(isWork)).map(i => i.we.variant ?? '')))], variant = vr ?? vars[0] ?? '', mine = hist.map(f => ({ f, sets: f.items.filter(i => i.we.exercise_id === id && (i.we.variant ?? '') === variant).flatMap(i => i.sets) })).filter(x => x.sets.some(isWork)), b = bestOf(mine.flatMap(x => x.sets)), lo = e.measure === 'wr' || e.measure === 'bw'
  const pts = points(id, hist, get, variant), adv = mine.length && (lo || e.measure === 'as') ? advise(tex ?? { sets: 3, rep_min: 8, rep_max: 12, target_rir: 2 }, mine.map(x => x.sets), pref?.increment_kg ?? e.increment_kg, e.measure) : null, at = [...b.repsAt].reduce((m, [w, r]) => m.set(r, Math.max(m.get(r) ?? 0, w)), new Map<number, number>()), views = ([['weight', 'Váha'], ['reps', 'Opak.'], ['volume', 'Objem'], ['e1rm', '1RM']] as [View, string][]).filter(([k]) => pts.filter(p => p[k]).length > 1), cur = views.some(v => v[0] === view) ? view : views[0]?.[0]
  return <Page title={e.name} backTo="plany/cviky" tone="var(--data)" sub={`${EQUIPMENT[e.equipment]}, ${MEASURE[e.measure].toLowerCase()}${e.sides === 2 ? ', váha na jednu stranu' : ''}`} right={e.custom && <button className="icb" aria-label="Upraviť cvik" onClick={() => setEdit(true)}><Pencil size={20} /></button>}>
    {hasMove(id) ? <div className="grid items-center gap-2" style={{ gridTemplateColumns: 'minmax(0,1.45fr) minmax(0,1fr)' }}><Move id={id} name={e.name} muscle={e.primary[0]} /><BodyMap level={lvl(e)} /></div> : e.primary.length > 0 && <div className="mx-auto" style={{ maxWidth: 250 }}><BodyMap level={lvl(e)} /></div>}
    <p className="mt-4 mb-0"><b>{e.primary.map(m => MUSCLE_NAME[m]).join(', ')}</b>{e.secondary.length > 0 && <span className="text-mut">, pomáha {e.secondary.map(m => MUSCLE_NAME[m].toLowerCase()).join(', ')}</span>}</p>
    {mine.length > 0 && <div className="mt-8"><Metrics items={[lo && b.weight > 0 && [num(b.weight), 'najvyššia váha', 'kg'], lo && b.e1rm > 0 && [num(b.e1rm, 1), 'odhad 1RM', 'kg'], e.measure === 'bw' && b.reps > 0 && [b.reps, 'najviac opakovaní'], b.seconds > 0 && [clock(b.seconds), 'najdlhší čas'], [mine.length, 'tréningov']]} /></div>}
    {vars.length > 1 && <label className="block mt-6">Stroj alebo vybavenie<select className="field mt-1.5" value={variant} onChange={x => setVr(x.target.value)}>{vars.map(x => <option key={x} value={x}>{x || 'Bez označenia'}</option>)}</select></label>}
    {adv && <section className="card mt-8 flex gap-4 items-center"><div className="flex-1"><h3>Nabudúce</h3><p className="text-mut text-[.95rem] mt-1">{adv.why}</p></div>{adv.weight !== null && adv.weight > 0 && <span className="big whitespace-nowrap" style={{ fontSize: 40, color: adv.kind === 'up' ? 'var(--ok)' : undefined }}>{num(adv.weight)}<small>kg</small></span>}</section>}
    {cur && lo && <Sec title="Vývoj">{views.length > 1 && <div className="mb-5"><Seg label="Graf" value={cur} onChange={setView} items={views} /></div>}<Chart key={cur} pr unit={cur === 'reps' ? '' : 'kg'} fmt={v => num(v, cur === 'e1rm' ? 1 : cur === 'volume' ? 0 : 2)} data={pts.filter(p => p[cur] !== null).map(p => ({ at: p.at, label: fmtDate(p.at), v: p[cur], sub: cur === 'weight' ? `${p.reps} opak.` : cur === 'reps' ? `${num(p.weight)} kg` : undefined }))} /><p className="text-mut text-[.9rem] mt-3">{cur === 'e1rm' ? 'Odhad podľa Epleyho vzorca zo sérií do 12 opakovaní, nie namerané maximum.' : cur === 'reps' ? 'Najviac opakovaní s najťažšou váhou toho dňa.' : 'Zlatý bod je osobný rekord.'}</p></Sec>}
    {at.size > 1 && e.measure === 'wr' && <Sec title="Najťažšie na počet opakovaní"><div className="hs">{[...at].sort((x, y) => x[0] - y[0]).map(([r, w]) => <div key={r} className="rounded-[20px] bg-s1 text-center px-5 py-3.5"><span className="big block" style={{ fontSize: 26 }}>{num(w)}</span><span className="text-mut text-[.86rem]">{r}×</span></div>)}</div></Sec>}
    {(e.technique || e.mistakes.length > 0) && <Sec title="Technika">{e.technique && <p>{e.technique}</p>}{e.mistakes.length > 0 && <><h3 className="mt-5 mb-1">Na čo si dať pozor</h3><ul className="list-disc pl-5 text-mut">{e.mistakes.map(m => <li key={m}>{m}</li>)}</ul></>}</Sec>}
    <label className="block mt-7">Moja poznámka<textarea key={pref?.updated_at ?? 'n'} className="field mt-1.5" rows={2} maxLength={500} placeholder="Nastavenie sedadla, úchop, na čo si dať pozor" defaultValue={pref?.note ?? ''} onBlur={x => { if (x.target.value !== (pref?.note ?? '')) void put('exercise_prefs', { increment_kg: null, ...pref, id, note: x.target.value }) }} /></label>
    {e.alternatives.length > 0 && <Sec title="Náhrady"><div className="list">{e.alternatives.map(a => <Row key={a} title={get(a).name} sub={EQUIPMENT[get(a).equipment]} onClick={() => go('cvik/' + a)} />)}</div></Sec>}
    <Sec title="História">{mine.length ? <div className="list">{mine.map(({ f, sets }) => <Row key={f.session.id} title={<span className="num">{sets.filter(isWork).map(s => lineOf(s, e.measure)).join('  ')}</span>} sub={relDay(f.session.started_at)} onClick={() => go('zaznam/' + f.session.id)} />)}</div> : <p className="text-mut">Tento cvik si ešte nezapísal.</p>}</Sec>
    {e.custom && <button className="btn btn-d w-full mt-8" onClick={() => setDel(true)}><Trash2 size={19} />Odstrániť cvik</button>}
    {edit && <ExerciseForm ex={e} onClose={() => setEdit(false)} />}{del && <Confirm title={`Odstrániť ${e.name}?`} text="Z výberu zmizne, staré tréningy ostanú." yes="Odstrániť" onYes={async () => { await remove('exercises', id); go('plany/cviky') }} onClose={() => setDel(false)} />}
  </Page>
}
