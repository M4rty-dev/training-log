import { ArrowDown, ArrowUp, Check, Delete, Ellipsis, Flame, Info, Link2, Mic, Plus, Repeat, Tag, Weight, StickyNote, Trash2, Trophy } from 'lucide-react'
import { useLiveQuery } from 'dexie-react-hooks'
import Dexie from 'dexie'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import type { Exercise, Measure } from '../data/exercises'
import { MUSCLE_NAME } from '../data/muscles'
import { db, patch, put, remove } from '../db/db'
import type { SetType, WorkoutExercise, WorkoutSet } from '../db/types'
import { addExercise, addSet, historyOf, itemsOf, moveItem, removeExercise, setWarmups, setsOf, startRest, swapExercise } from '../db/workout'
import { clock, relDay } from '../logic/dates'
import { num } from '../logic/format'
import { warmups } from '../logic/plates'
import { SET_TYPE, advise, recordIn, type Advice } from '../logic/training'
import { ExercisePicker } from './ExercisePicker'
import { cachedHistory, go, useExercises } from './hooks'
import { Confirm, Row, Sheet, Stepper } from './kit'
import { PlateSheet } from './PlateSheet'
import { Dictate, VariantSheet } from './SetTools'
import { unlock } from './sound'

type Field = 'weight_kg' | 'reps' | 'rir' | 'seconds' | 'meters'
const FIELDS: Record<Measure, Field[]> = { wr: ['weight_kg', 'reps', 'rir'], bw: ['weight_kg', 'reps', 'rir'], as: ['weight_kg', 'reps', 'rir'], t: ['seconds'], dt: ['meters', 'seconds'], wd: ['weight_kg', 'meters'] }
const HEAD = (f: Field, m: Measure) => f === 'weight_kg' ? (m === 'bw' ? '+ kg' : m === 'as' ? 'dopomoc' : 'kg') : { reps: 'opak.', rir: 'RIR', seconds: 'čas', meters: 'metre' }[f]
const show = (f: Field, v: number | null) => v === null ? '' : f === 'seconds' ? clock(v) : num(v)
const prevText = (s: WorkoutSet | undefined, m: Measure) => !s ? '–' : m === 't' ? clock(s.seconds ?? 0) : m === 'dt' ? `${num(s.meters)} m` : m === 'wd' ? `${num(s.weight_kg)} × ${num(s.meters)} m` : `${s.weight_kg ? num(s.weight_kg) + ' × ' : ''}${num(s.reps)}${s.rir !== null ? ` @${num(s.rir)}` : ''}`
export const targetText = (w: { sets: number; rep_min: number; rep_max: number; target_rir: number | null; rest_s: number }, m: Measure) => m === 't' || m === 'dt' ? `${w.sets} série, pauza ${clock(w.rest_s)}` : `${w.sets} × ${w.rep_min}–${w.rep_max}${m === 'wd' ? ' m' : ''}${w.target_rir !== null ? `, RIR ${num(w.target_rir)}` : ''}, pauza ${clock(w.rest_s)}`
interface Cur { set: WorkoutSet; field: Field; ex: Exercise; we: WorkoutExercise; inc: number; ph: number | null }
interface Item { we: WorkoutExercise; sets: WorkoutSet[]; prev: WorkoutSet[]; prevAt: string | null; past: WorkoutSet[]; advice: Advice; inc: number }

/** Cviky a série jedného tréningu. live = práve prebieha (pauzy, odporúčania), inak úprava starého záznamu. */
export const SessionEditor = ({ id, live, startedAt }: { id: string; live: boolean; startedAt: string }) => {
  const { get } = useExercises(), [cur, setCur] = useState<Cur | null>(null), [add, setAdd] = useState(false)
  /* staršie tréningy sa počas zápisu nemenia, stačí ich prečítať raz */
  const [ready] = useState(cachedHistory), cache = useRef(new Map<string, ReturnType<typeof historyOf>>()), past = (e: string, v: string) => { const k = e + '|' + v; if (!cache.current.has(k)) cache.current.set(k, ready ? Promise.resolve(ready.filter(f => f.session.started_at < startedAt).flatMap(f => { const sets = f.items.filter(i => i.we.exercise_id === e && (i.we.variant ?? '') === v).flatMap(i => i.sets).filter(s => s.done); return sets.length ? [{ session: f.session, sets }] : [] })) : Promise.resolve(Dexie.ignoreTransaction(() => historyOf(e, startedAt, v)))); return cache.current.get(k)! }
  const items = useLiveQuery(async () => Promise.all((await itemsOf(id)).map(async (we): Promise<Item> => { const ex = get(we.exercise_id), h = await past(we.exercise_id, we.variant ?? ''), inc = (await db.exercise_prefs.get(we.exercise_id))?.increment_kg ?? ex.increment_kg; return { we, sets: await setsOf(we.id), prev: (h[0]?.sets ?? []).filter(s => s.type !== 'warmup'), prevAt: h[0]?.session.started_at ?? null, past: h.flatMap(x => x.sets), advice: advise(we, h.map(x => x.sets), inc, ex.measure), inc } })), [id, get, startedAt])
  if (!items) return null

  /* sivé číslo v klávesnici: opakovania z poslednej hotovej série, na potvrdenie stačí jedno ťuknutie */
  const repsPh = (it: Item, s: WorkoutSet) => it.sets.filter(x => x.done && x.type === s.type && x.position < s.position).at(-1)?.reps ?? null
  const complete = async (it: Item, s: WorkoutSet, i: number) => {
    unlock(); await patch('workout_sets', s.id, { done: true, done_at: s.done_at ?? new Date().toISOString() }); setCur(null)
    /* v supersete sa pauza spustí až po poslednom cviku */
    const pair = it.we.superset && items[i + 1]
    if (live && !pair) await startRest(it.we.id, s.type === 'warmup' ? Math.min(60, it.we.rest_s) : it.we.rest_s)
    if (live && pair) document.getElementById('we-' + pair.we.id)?.scrollIntoView({ behavior: 'smooth', block: 'center' })
  }
  const next = async (c: Cur, value: number | null | undefined) => {
    const f = FIELDS[c.ex.measure], fresh = { ...c.set, ...(value !== undefined ? { [c.field]: value } : {}) } as WorkoutSet
    if (value !== undefined) await patch('workout_sets', c.set.id, { [c.field]: value })
    const n = f[f.indexOf(c.field) + 1], it = items.find(x => x.we.id === c.we.id)!; if (n && !fresh.done) return setCur({ ...c, set: fresh, field: n, ph: n === 'reps' ? repsPh(it, fresh) : null })
    if (fresh.done) return setCur(null)
    const i = items.findIndex(x => x.we.id === c.we.id); await complete(items[i], fresh, i)
  }
  const check = async (it: Item, s: WorkoutSet, i: number, ph: number | null) => {
    unlock(); if (s.done) return patch('workout_sets', s.id, { done: false, done_at: null })
    const ex = get(it.we.exercise_id), f = FIELDS[ex.measure], w = s.weight_kg ?? ph; let row = s
    if (f.includes('weight_kg') && s.weight_kg === null && (w !== null || ex.measure === 'bw')) { row = { ...s, weight_kg: w ?? 0 }; await patch('workout_sets', s.id, { weight_kg: w ?? 0 }) }
    const miss = f.find(x => x !== 'rir' && row[x] === null); if (miss) return setCur({ set: row, field: miss, ex, we: it.we, inc: it.inc, ph: miss === 'reps' ? repsPh(it, row) : null }); await complete(it, row, i)
  }
  /* na rade je prvá neodškrtnutá séria od cviku, kde si naposledy niečo dokončil */
  const at = (it: Item) => it.sets.reduce((m, s) => s.done && s.done_at && s.done_at > m ? s.done_at : m, ''), lastAt = items.reduce((m, it) => at(it) > m ? at(it) : m, ''), k0 = Math.max(0, items.findIndex(it => lastAt && at(it) === lastAt)), now = live ? [...items.slice(k0), ...items.slice(0, k0)].flatMap(it => it.sets.filter(s => !s.done))[0]?.id : undefined
  return <>
    {items.length === 0 && <p className="text-mut mb-4">Zatiaľ bez cvikov.</p>}
    {items.map((it, i) => <Block key={it.we.id} it={it} i={i} items={items} live={live} now={now} fold={live && it.sets.length > 0 && it.sets.every(s => s.done) && i !== k0} cur={cur} linked={i > 0 && items[i - 1].we.superset} open={(s, field, ph) => setCur({ set: s, field, ex: get(it.we.exercise_id), we: it.we, inc: it.inc, ph: field === 'reps' ? repsPh(it, s) : ph })} check={(s, ph) => check(it, s, i, ph)} />)}
    <button className="btn w-full" onClick={() => setAdd(true)}><Plus size={20} />Pridať cvik</button>
    {add && <ExercisePicker title="Pridať cvik" onClose={() => setAdd(false)} onPick={e => addExercise(id, e)} />}
    {cur && <Pad key={cur.set.id + cur.field} cur={cur} next={v => next(cur, v)} close={() => setCur(null)} last={FIELDS[cur.ex.measure].at(-1) === cur.field} />}
    {cur && <div style={{ height: 330 }} />}
  </>
}

const Block = ({ it, i, items, live, now, fold, cur, open, check, linked }: { it: Item; i: number; items: Item[]; live: boolean; now?: string; fold: boolean; cur: Cur | null; linked: boolean; open: (s: WorkoutSet, f: Field, ph: number | null) => void; check: (s: WorkoutSet, ph: number | null) => void }) => {
  const { we, sets, prev, prevAt, past, advice } = it, { get } = useExercises(), ex = get(we.exercise_id), f = FIELDS[ex.measure], [menu, setMenu] = useState(false), [type, setType] = useState<WorkoutSet | null>(null), [shown, setShown] = useState(false)
  let n = 0; const seen: WorkoutSet[] = [], weightPh = (idx: number) => { const d = sets.slice(0, idx).reverse().find(s => s.type !== 'warmup' && s.weight_kg !== null); return d?.weight_kg ?? advice.weight ?? prev[0]?.weight_kg ?? null }
  if (fold && !shown && !we.superset && !linked) { const top = sets.filter(s => s.type !== 'warmup'); return <button id={'we-' + we.id} className="w-full flex items-center gap-3 rounded-[20px] bg-s1 px-4 py-3 mb-3 text-left" aria-label={`${ex.name}, hotové, rozbaliť`} onClick={() => setShown(true)}><span className="flex-1 min-w-0"><span className="block font-semibold leading-snug">{ex.name}</span><span className="block text-mut text-[.92rem] num font-normal">{top.map(s => prevText({ ...s, rir: null }, ex.measure)).join(', ')}</span></span><span className="grid place-items-center rounded-full bg-ok flex-none" style={{ width: 28, height: 28, color: '#04240f' }}><Check size={18} strokeWidth={3.5} /></span></button> }
  return <section id={'we-' + we.id} className={`rounded-[20px] bg-s1 ${now && sets.some(s => s.id === now) ? 'live' : ''} px-3 pt-3 pb-2 ${we.superset ? 'mb-1 rounded-b-md' : 'mb-4'} ${linked ? 'rounded-t-md' : ''}`} aria-label={ex.name}>
    {(we.superset || linked) && <p className="flex items-center gap-1.5 text-acc font-semibold text-[.9rem] px-1 mb-1"><Link2 size={16} />Superset</p>}
    <div className="flex items-start"><button className="flex-1 min-w-0 text-left px-1" onClick={() => go('cvik/' + ex.id)}><h2>{ex.name}</h2><span className="block text-mut text-[.9rem] leading-snug">{ex.primary.map(m => MUSCLE_NAME[m]).join(', ')}{prevAt && `, naposledy ${relDay(prevAt)}`}</span></button><button className="icb" aria-label={`Možnosti: ${ex.name}`} onClick={() => setMenu(true)}><Ellipsis size={24} /></button></div>
    <p className="px-1 mt-1 font-semibold text-[.97rem]">{targetText(we, ex.measure)}</p>{we.variant && <p className="px-1 text-mut text-[.92rem]">{we.variant}</p>}
    {live && (ex.measure === 'wr' || ex.measure === 'bw' || ex.measure === 'as') && <p className="px-1 mt-1 text-[.95rem] leading-snug"><b className={advice.kind === 'up' ? 'text-ok' : 'text-acc'}>{advice.weight !== null && (ex.measure !== 'bw' || advice.weight > 0) ? `${num(advice.weight)} kg. ` : ''}</b><span className="text-mut">{advice.why}</span></p>}
    {we.note && <p className="px-1 mt-1.5 flex gap-2 text-[.95rem]"><StickyNote size={17} className="flex-none mt-1 text-gold" />{we.note}</p>}
    <div className="sets mt-2" style={{ gridTemplateColumns: `24px minmax(0,1.15fr) ${f.map(x => x === 'rir' ? 'minmax(0,.75fr)' : 'minmax(0,1.1fr)').join(' ')} 48px` }}>
      <div className="hd"><span>č.</span><span>minule</span>{f.map(x => <span key={x}>{HEAD(x, ex.measure)}</span>)}<span /></div>
      {sets.map((s, idx) => { const work = s.type !== 'warmup'; if (work) n++; const p = work ? prev[n - 1] : undefined, ph = work ? weightPh(idx) : null, pr = s.done ? recordIn(s, [...past, ...seen], ex.measure) : null; if (s.done) seen.push(s)
        return <div key={s.id} className={s.done ? 'dn' : s.id === now ? 'cu' : ''} aria-current={s.id === now ? 'step' : undefined}><button className="sno" aria-label={`Séria ${work ? n : 'rozcvičovacia'}, zmeniť typ`} style={s.type !== 'work' ? { color: 'var(--gold)' } : undefined} onClick={() => setType(s)}><span>{SET_TYPE[s.type][0] || n}</span></button><span className="prv">{prevText(p, ex.measure)}</span>
          {f.map(x => { const v = s[x], g = x === 'weight_kg' ? ph : null; return <button key={x} aria-label={`${HEAD(x, ex.measure)}, séria ${n}`} className={`cell ${v === null ? 'ph' : ''} ${cur?.set.id === s.id && cur.field === x ? 'cur' : ''}`} onClick={() => open(s, x, g)}>{v === null ? (g !== null && !s.done ? show(x, g) : '–') : show(x, v)}</button> })}
          <button className={`ck ${s.done ? 'popped' : ''}`} aria-pressed={s.done} aria-label={`Séria ${n} hotová`} onClick={() => check(s, ph)}><Check size={26} strokeWidth={3} /></button>
          {pr && <p className="flex items-center gap-1.5 text-gold font-semibold text-[.92rem] py-1" style={{ gridColumn: '1 / -1' }}><Trophy size={17} />Osobný rekord: {pr}</p>}</div> })}
    </div>
    <button className="btn btn-t w-full" style={{ minHeight: 44 }} onClick={() => addSet(we.id)}><Plus size={18} />Pridať sériu</button>
    {type && <TypeSheet s={type} onClose={() => setType(null)} />}
    {menu && <Menu it={it} ex={ex} i={i} items={items} live={live} onClose={() => setMenu(false)} />}
  </section>
}

const TypeSheet = ({ s, onClose }: { s: WorkoutSet; onClose: () => void }) => <Sheet title="Séria" onClose={onClose}><div className="list mb-3">{(Object.keys(SET_TYPE) as SetType[]).map(t => <Row key={t} title={SET_TYPE[t][1]} sub={{ warmup: 'Nepočíta sa do objemu ani rekordov', work: undefined, drop: 'Hneď po sérii, s menšou váhou', failure: 'Do posledného možného opakovania', backoff: 'Ľahšia séria po hlavných' }[t]} right={s.type === t ? <Check className="text-acc" /> : <span />} onClick={async () => { await patch('workout_sets', s.id, { type: t }); onClose() }} />)}</div><button className="btn btn-d w-full" onClick={async () => { await remove('workout_sets', s.id); onClose() }}><Trash2 size={19} />Odstrániť sériu</button></Sheet>

const Menu = ({ it, ex, i, items, live, onClose }: { it: Item; ex: Exercise; i: number; items: Item[]; live: boolean; onClose: () => void }) => {
  const { we } = it, { get } = useExercises(), [swap, setSwap] = useState(false), [del, setDel] = useState(false), [note, setNote] = useState(we.note), [tool, setTool] = useState<'' | 'plates' | 'var' | 'dict'>(''), heavy = it.sets.find(s => s.type !== 'warmup' && s.weight_kg !== null)?.weight_kg ?? it.advice.weight ?? it.prev[0]?.weight_kg ?? 0, warm = warmups(heavy, { inc: it.inc, equipment: ex.equipment, measure: ex.measure, rep_max: we.rep_max, compound: ex.secondary.length >= 2, fresh: !items.slice(0, i).some(y => y.sets.some(s => s.done) && [...get(y.we.exercise_id).primary, ...get(y.we.exercise_id).secondary].some(m => ex.primary.includes(m))) }), set = (f: Partial<WorkoutExercise>) => patch('workout_exercises', we.id, f), run = (f: () => unknown) => async () => { await f(); onClose() }, ics: ReactNode[] = [<Flame key={0} />, <Link2 key={1} />, <ArrowUp key={2} />, <ArrowDown key={3} />, <Repeat key={4} />, <Info key={5} />]
  if (swap) return <ExercisePicker title="Vymeniť cvik" near={ex} onClose={onClose} onPick={e => swapExercise(we, e)} />
  if (tool === 'plates') return <PlateSheet weight={heavy || null} onClose={() => setTool('')} />
  if (tool === 'var') return <VariantSheet we={we} ex={ex} onClose={onClose} />
  if (tool === 'dict') return <Dictate we={we} onClose={onClose} />
  if (del) return <Confirm title={`Odstrániť ${ex.name}?`} text="Zmaže sa cvik aj jeho série z tohto tréningu. Šablóna ostane rovnaká." yes="Odstrániť" onYes={() => removeExercise(we)} onClose={onClose} />
  return <Sheet title={ex.name} onClose={async () => { if (note !== we.note) await set({ note: note.slice(0, 500) }); onClose() }}>
    <label className="block mb-4">Poznámka k cviku<textarea className="field mt-1" rows={2} maxLength={500} placeholder="Napríklad nastavenie sedadla" value={note} onChange={e => setNote(e.target.value)} onBlur={() => set({ note: note.slice(0, 500) })} /></label>
    <Stepper label="Pauza" value={we.rest_s} step={15} max={900} fmt={clock} set={v => set({ rest_s: v })} />
    <Stepper label="Opakovania od" value={we.rep_min} min={1} max={we.rep_max} set={v => set({ rep_min: v })} /><Stepper label="Opakovania do" value={we.rep_max} min={we.rep_min} max={200} set={v => set({ rep_max: v })} />
    <Stepper label="Krok váhy (kg)" value={it.inc} step={.25} min={0} max={20} fmt={num} set={async v => { const p = await db.exercise_prefs.get(ex.id); await put('exercise_prefs', { note: '', ...p, id: ex.id, increment_kg: v }) }} />
    <div className="list my-4">{live && warm.length > 0 && <Row lead={ics[0]} title="Rozcvička podľa váhy" sub={warm.map(w => `${num(w.weight_kg)} kg × ${w.reps}`).join(', ')} right={<span />} onClick={run(() => setWarmups(we.id, warm))} />}{live && <Row lead={ics[0]} title="Pridať rozcvičovaciu sériu" right={<span />} onClick={run(() => addSet(we.id, 'warmup'))} />}{ex.equipment === 'barbell' && <Row lead={<Weight />} title="Kotúče na činku" onClick={() => setTool('plates')} />}{live && ex.measure !== 't' && ex.measure !== 'dt' && <Row lead={<Mic />} title="Nadiktovať sériu" onClick={() => setTool('dict')} />}<Row lead={<Tag />} title="Stroj alebo vybavenie" sub={we.variant || 'Vlastná história pre každý stroj'} onClick={() => setTool('var')} />{(we.superset || i < items.length - 1) && <Row lead={ics[1]} title={we.superset ? 'Zrušiť superset' : `Superset s ${items[i + 1] ? 'ďalším cvikom' : ''}`} sub={we.superset ? undefined : 'Pauza sa spustí až po druhom cviku'} right={<span />} onClick={run(() => set({ superset: !we.superset }))} />}{i > 0 && <Row lead={ics[2]} title="Posunúť vyššie" right={<span />} onClick={run(() => moveItem('workout_exercises', items.map(x => x.we), i, -1))} />}{i < items.length - 1 && <Row lead={ics[3]} title="Posunúť nižšie" right={<span />} onClick={run(() => moveItem('workout_exercises', items.map(x => x.we), i, 1))} />}<Row lead={ics[4]} title="Vymeniť za iný cvik" sub="Hotové série ostanú pri pôvodnom cviku" right={<span />} onClick={() => setSwap(true)} /><Row lead={ics[5]} title="Technika a história" onClick={run(() => go('cvik/' + ex.id))} /></div>
    <button className="btn btn-d w-full" onClick={() => setDel(true)}><Trash2 size={19} />Odstrániť cvik</button>
  </Sheet>
}

/** Klávesnica na zápis série: číslo, potvrdiť, číslo, potvrdiť. RIR potvrdí celú sériu jedným ťuknutím. */
const Pad = ({ cur, next, close, last }: { cur: Cur; next: (v: number | null | undefined) => void; close: () => void; last: boolean }) => {
  const { field, set, ex, inc } = cur, start = set[field] ?? cur.ph, [buf, setBuf] = useState<string | null>(null), time = field === 'seconds', int = field !== 'weight_kg'
  useEffect(() => { const e = document.querySelector('.cell.cur')?.getBoundingClientRect(), room = innerHeight - 330; if (e && (e.bottom > room || e.top < 90)) scrollBy({ top: e.bottom - room + 24, behavior: 'smooth' }) }, [])
  const parse = (b: string) => b === '' ? null : time ? +b.slice(0, -2) * 60 + +b.slice(-2) : parseFloat(b.replace(',', '.')), v = buf === null ? start : parse(buf), max = time ? 86400 : field === 'meters' ? 100000 : 1000, bad = v !== null && (Number.isNaN(v) || v > max)
  const key = (k: string) => setBuf(b => { const x = b ?? ''; if (k === '⌫') return b === null ? '' : x.slice(0, -1); if (k === ',') return int || x.includes(',') ? x : (x || '0') + ','; const y = x === '0' ? k : x + k; return y.replace(/\D/g, '').length > (time ? 6 : 5) || /,\d{3}/.test(y) ? x : y })
  const bump = (d: number) => { const y = Math.max(0, +(((v ?? 0) + d).toFixed(2))); setBuf(time ? `${Math.floor(y / 60)}${String(y % 60).padStart(2, '0')}` : String(y).replace('.', ',')) }, step = field === 'weight_kg' ? inc || 1 : field === 'reps' ? 1 : 5
  const label = { weight_kg: ex.measure === 'as' ? 'Dopomoc v kg' : ex.measure === 'bw' ? 'Pridaná váha v kg' : ex.sides === 2 ? 'Váha jednej ruky v kg' : 'Váha v kg', reps: ex.sides === 2 && ex.equipment !== 'dumbbell' ? 'Opakovania na stranu' : 'Opakovania', rir: 'Koľko by si ešte vládal?', seconds: 'Čas', meters: 'Metre' }[field]
  return <div className="fixed inset-x-0 bottom-0 z-30 bg-s1 border-t border-s3 rounded-t-[22px]" role="dialog" aria-label={label}><div className="mx-auto max-w-[640px] px-3 pt-2" style={{ paddingBottom: 'calc(10px + env(safe-area-inset-bottom))' }}>
    <div className="flex items-center min-h-[50px] pl-2"><span className="flex-1 leading-tight"><span className="block text-mut text-[.88rem]">{ex.name}</span><span className="font-semibold">{label}</span></span>{field !== 'rir' && <span className={`num text-[2rem] px-2 ${buf === null ? 'text-mut' : ''}`} aria-live="polite">{v === null || Number.isNaN(v) ? '–' : time ? clock(v) : buf ?? num(v)}</span>}<button className="icb" aria-label="Zavrieť" onClick={close}><ArrowDown size={22} /></button></div>
    {field === 'rir' ? <div className="pad pt-1">{[0, 1, 2, 3, 4, 5].map(r => <button key={r} style={{ minHeight: 66 }} onClick={() => next(r)}>{r === 5 ? '5+' : r}</button>)}<button className="op" style={{ gridColumn: 'span 2' }} onClick={() => next(null)}>Nezapisovať</button></div>
      : <div className="pad">{['1', '2', '3'].map(k => <button key={k} onClick={() => key(k)}>{k}</button>)}<button className="op" onClick={() => bump(step)}>+{num(step)}</button>{['4', '5', '6'].map(k => <button key={k} onClick={() => key(k)}>{k}</button>)}<button className="op" onClick={() => bump(-step)}>−{num(step)}</button>{['7', '8', '9'].map(k => <button key={k} onClick={() => key(k)}>{k}</button>)}<button aria-label="Zmazať" className="grid place-items-center" onClick={() => key('⌫')}><Delete size={24} /></button><button disabled={int} style={int ? { opacity: .25 } : undefined} onClick={() => key(',')}>,</button><button onClick={() => key('0')}>0</button><button className="go" style={{ gridColumn: 'span 2' }} disabled={bad} onClick={() => next(v)}>{set.done ? 'Uložiť' : last ? 'Hotovo' : 'Ďalej'}</button></div>}
  </div></div>
}
