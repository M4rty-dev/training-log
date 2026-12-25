import { ArrowDown, ArrowUp, CalendarDays, Check, Link2, Plus, Trash2 } from 'lucide-react'
import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { alive, db, patch, put, remove, uid } from '../db/db'
import type { PlanDay, Sport, TemplateExercise } from '../db/types'
import { moveItem, newPrescription } from '../db/workout'
import { DAYS, addDays, clock, weekStart, weekday } from '../logic/dates'
import { num, plural } from '../logic/format'
import { ExerciseList, ExercisePicker } from '../ui/ExercisePicker'
import { go, useExercises, useHistory, useSettings } from '../ui/hooks'
import { Confirm, Page, Row, Seg, Sheet, Stepper, Toggle } from '../ui/kit'
import { targetText } from '../ui/SessionEditor'
import { SPORT } from '../ui/sport'
import { GoalsTab } from './Goals'
import { Dot, isDone, usePlan } from './Home'
import { onDay } from '../logic/summary'
import { useTemplates } from './Train'

export const Plans = ({ tab }: { tab: string }) => {
  const t = (['sablony', 'cviky', 'ciele'].includes(tab) ? tab : 'tyzden') as 'tyzden' | 'sablony' | 'cviky' | 'ciele'
  return <Page title="Plány" right={<button className="icb" aria-label="Kalendár" onClick={() => go('kalendar')}><CalendarDays size={24} /></button>}><Seg label="Časť" value={t} onChange={v => { location.replace('#/plany/' + v) }} items={[['tyzden', 'Týždeň'], ['sablony', 'Šablóny'], ['cviky', 'Cviky'], ['ciele', 'Ciele']]} /><div className="h-5" />{t === 'tyzden' ? <WeekPlan /> : t === 'sablony' ? <Templates /> : t === 'ciele' ? <GoalsTab /> : <ExerciseList onPick={e => go('cvik/' + e.id)} />}</Page>
}
const WeekPlan = () => {
  const plan = usePlan(), hist = useHistory(), [edit, setEdit] = useState<PlanDay | null>(null); if (!plan || !hist) return null
  const now = new Date(), mon = weekStart(now), today = weekday(now)
  const blank = (weekday: number): PlanDay => ({ id: '', weekday, position: 99, sport: 'crossfit', title: 'CrossFit', template_id: null, optional: false, updated_at: '', deleted: false, dirty: 1 })
  return <>{DAYS.map((d, i) => { const date = addDays(mon, i), day = onDay(hist, date); return <section key={d} className="mb-4"><div className="flex items-center gap-2"><h2>{d}</h2><span className="flex-1 text-mut num font-normal">{date.getDate()}. {date.getMonth() + 1}.{i === today && <span className="ml-2 rounded-md bg-ink text-bg px-2 py-0.5 text-[.82rem] font-semibold">dnes</span>}</span><button className="icb text-acc" aria-label={`Pridať na ${d.toLowerCase()}`} onClick={() => setEdit(blank(i))}><Plus size={22} /></button></div><div className="list">{plan.filter(p => p.weekday === i).map(p => <Row key={p.id} lead={<Dot sport={p.sport} off={!isDone(p, day)} />} title={p.title} sub={[p.title === SPORT[p.sport] ? '' : SPORT[p.sport], p.optional ? 'voliteľné' : ''].filter(Boolean).join(', ') || undefined} right={isDone(p, day) ? <span className="flex items-center gap-1 text-ok font-semibold text-[.95rem]"><Check size={18} strokeWidth={3} />Hotové</span> : undefined} onClick={() => setEdit(p)} />)}{!plan.some(p => p.weekday === i) && <p className="text-mut p-4 mb-0">Voľno</p>}</div></section> })}{edit && <DaySheet p={edit} onClose={() => setEdit(null)} />}</>
}
const DaySheet = ({ p, onClose }: { p: PlanDay; onClose: () => void }) => {
  const [f, set] = useState(p), tpl = useTemplates() ?? [], ok = f.title.trim() && (f.sport !== 'strength' || f.template_id)
  const save = async () => { await put('plan_days', { ...f, id: f.id || uid(), title: f.title.trim() }); onClose() }
  return <Sheet title={p.id ? 'Upraviť deň' : 'Pridať do plánu'} onClose={onClose} foot={<button className="btn btn-p w-full" disabled={!ok} onClick={save}>Uložiť</button>}>
    <label className="block mb-3">Deň<select className="field mt-1" value={f.weekday} onChange={e => set({ ...f, weekday: +e.target.value })}>{DAYS.map((d, i) => <option key={d} value={i}>{d}</option>)}</select></label>
    <label className="block mb-3">Druh<select className="field mt-1" value={f.sport} onChange={e => { const v = e.target.value as Sport; set({ ...f, sport: v, title: v === 'strength' ? tpl[0]?.name ?? '' : SPORT[v], template_id: v === 'strength' ? tpl[0]?.id ?? null : null }) }}>{Object.entries(SPORT).map(([k, n]) => <option key={k} value={k}>{n}</option>)}</select></label>
    {f.sport === 'strength' ? <label className="block mb-3">Šablóna<select className="field mt-1" value={f.template_id ?? ''} onChange={e => set({ ...f, template_id: e.target.value, title: tpl.find(t => t.id === e.target.value)?.name ?? f.title })}>{tpl.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}</select></label> : <label className="block mb-3">Názov<input className="field mt-1" maxLength={60} value={f.title} onChange={e => set({ ...f, title: e.target.value })} /></label>}
    <div className="list mb-3"><Toggle title="Voliteľný tréning" sub="Neráta sa medzi povinné" on={f.optional} set={v => set({ ...f, optional: v })} /></div>
    {p.id && <button className="btn btn-d w-full" onClick={async () => { await remove('plan_days', p.id); onClose() }}><Trash2 size={19} />Odstrániť z plánu</button>}
  </Sheet>
}
const Templates = () => {
  const tpl = useTemplates(), { volume_pct } = useSettings(); if (!tpl) return null
  const add = async () => { const id = uid(); await put('templates', { id, name: 'Nová šablóna', note: '', sort: (tpl.at(-1)?.sort ?? 0) + 1 }); go('sablona/' + id) }
  return <><div className="list mb-4">{tpl.map(t => <Row key={t.id} title={t.name} sub={`${plural(t.items.length, 'cvik', 'cviky', 'cvikov')}, ${plural(t.items.reduce((a, x) => a + x.sets, 0), 'séria', 'série', 'sérií')}`} onClick={() => go('sablona/' + t.id)} />)}</div><button className="btn w-full mb-7" onClick={add}><Plus size={20} />Nová šablóna</button>
    <h2 className="mb-1">Nábeh objemu</h2><p className="text-mut">Začni s menej sériami a pridaj, keď ti prestane robiť problém regenerácia. Šablóny sa nemenia, skráti sa iba spustený tréning.</p><Seg label="Nábeh objemu" value={String(volume_pct)} onChange={v => patch('user_settings', 'me', { volume_pct: +v })} items={[['60', '60 %'], ['80', '80 %'], ['100', 'Plný']]} /></>
}
export const TemplateEdit = ({ id }: { id: string }) => {
  const { get } = useExercises(), { rest_s } = useSettings(), t = useLiveQuery(() => db.templates.get(id), [id]), items = useLiveQuery(async () => alive(await db.template_exercises.where('template_id').equals(id).toArray()).sort((a, b) => a.position - b.position), [id]), [add, setAdd] = useState(false), [sel, setSel] = useState<string | null>(null), [del, setDel] = useState(false)
  if (!t || !items || t.deleted) return null; const x = items.find(i => i.id === sel), i = items.findIndex(y => y.id === sel)
  const drop = async () => { await remove('template_exercises', items.map(y => y.id)); const d = alive(await db.plan_days.toArray()).filter(p => p.template_id === id); await remove('plan_days', d.map(p => p.id)); await remove('templates', id); go('plany/sablony') }
  return <Page title="Šablóna" backTo="plany/sablony">
    <label className="block mb-5">Názov<input key={t.id} className="field mt-1" maxLength={60} defaultValue={t.name} onBlur={e => { const n = e.target.value.trim(); if (n && n !== t.name) void patch('templates', id, { name: n }).then(async () => { for (const p of alive(await db.plan_days.toArray()).filter(p => p.template_id === id)) await patch('plan_days', p.id, { title: n }) }) }} /></label>
    {items.length > 0 && <div className="list mb-3">{items.map((e, k) => <Row key={e.id} lead={<span className="num text-mut w-6 text-center">{k + 1}</span>} title={get(e.exercise_id).name} sub={<>{targetText(e, get(e.exercise_id).measure)}{e.superset && <span className="flex items-center gap-1 text-acc"><Link2 size={15} />superset s ďalším</span>}</>} onClick={() => setSel(e.id)} />)}</div>}
    <button className="btn w-full mb-8" onClick={() => setAdd(true)}><Plus size={20} />Pridať cvik</button><button className="btn btn-d w-full" onClick={() => setDel(true)}><Trash2 size={19} />Odstrániť šablónu</button>
    {add && <ExercisePicker title="Pridať cvik" onClose={() => setAdd(false)} onPick={e => put('template_exercises', { id: uid(), template_id: id, ...newPrescription(e, (items.at(-1)?.position ?? -1) + 1, rest_s) })} />}
    {x && <ItemSheet x={x} i={i} items={items} onClose={() => setSel(null)} />}
    {del && <Confirm title={`Odstrániť ${t.name}?`} text="Zmizne aj z týždenného plánu. Hotové tréningy ostanú v histórii." yes="Odstrániť" onYes={drop} onClose={() => setDel(false)} />}
  </Page>
}
const ItemSheet = ({ x, i, items, onClose }: { x: TemplateExercise; i: number; items: TemplateExercise[]; onClose: () => void }) => {
  const { get } = useExercises(), ex = get(x.exercise_id), set = (f: Partial<TemplateExercise>) => patch('template_exercises', x.id, f), [swap, setSwap] = useState(false), rir = ex.measure === 'wr' || ex.measure === 'bw' || ex.measure === 'as', reps = rir || ex.measure === 'wd'
  if (swap) return <ExercisePicker title="Vymeniť cvik" near={ex} onClose={() => setSwap(false)} onPick={e => set({ exercise_id: e.id, target_rir: ['wr', 'bw', 'as'].includes(e.measure) ? x.target_rir ?? 2 : null })} />
  return <Sheet title={ex.name} onClose={onClose}><Stepper label="Série" value={x.sets} min={1} max={20} set={v => set({ sets: v })} />{reps && <><Stepper label={ex.measure === 'wd' ? 'Metre od' : 'Opakovania od'} value={x.rep_min} min={1} max={x.rep_max} set={v => set({ rep_min: v })} /><Stepper label={ex.measure === 'wd' ? 'Metre do' : 'Opakovania do'} value={x.rep_max} min={x.rep_min} max={200} set={v => set({ rep_max: v })} /></>}{rir && <Stepper label="Cieľové RIR" value={x.target_rir ?? 2} min={0} max={5} step={.5} fmt={num} set={v => set({ target_rir: v })} />}<Stepper label="Pauza" value={x.rest_s} step={15} max={900} fmt={clock} set={v => set({ rest_s: v })} />
    <label className="block my-3">Poznámka<textarea className="field mt-1" rows={2} maxLength={500} defaultValue={x.note} onBlur={e => set({ note: e.target.value })} /></label>
    <div className="list mb-3">{i < items.length - 1 && <Toggle title="Superset s ďalším cvikom" on={x.superset} set={v => set({ superset: v })} />}{i > 0 && <Row lead={<ArrowUp />} title="Posunúť vyššie" right={<span />} onClick={() => moveItem('template_exercises', items, i, -1)} />}{i < items.length - 1 && <Row lead={<ArrowDown />} title="Posunúť nižšie" right={<span />} onClick={() => moveItem('template_exercises', items, i, 1)} />}<Row title="Vymeniť za iný cvik" onClick={() => setSwap(true)} /></div>
    <button className="btn btn-d w-full" onClick={async () => { onClose(); await remove('template_exercises', x.id) }}><Trash2 size={19} />Odstrániť zo šablóny</button></Sheet>
}
