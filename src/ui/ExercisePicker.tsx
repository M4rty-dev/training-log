import { Plus, Search } from 'lucide-react'
import { useMemo, useState } from 'react'
import { EQUIPMENT, MEASURE, type Equipment, type Exercise, type Measure } from '../data/exercises'
import { MUSCLES, MUSCLE_NAME, type MuscleId } from '../data/muscles'
import { put, remove, uid } from '../db/db'
import { nrm } from '../logic/format'
import { useExercises } from './hooks'
import { MuscleThumb } from './BodyMap'
import { Chips, Sheet } from './kit'

export const muscleText = (e: Exercise) => e.primary.map(m => MUSCLE_NAME[m]).join(', ')
export const ExerciseList = ({ onPick, near }: { onPick: (e: Exercise) => void; near?: Exercise }) => {
  const { all } = useExercises(), [q, setQ] = useState(''), [m, setM] = useState<MuscleId | ''>(''), [eq, setEq] = useState<Equipment | ''>(''), [make, setMake] = useState(false)
  const found = useMemo(() => { const z = nrm(q).split(/\s+/).filter(Boolean); return all.filter(e => (!m || e.primary.includes(m) || e.secondary.includes(m)) && (!eq || e.equipment === eq) && z.every(w => nrm(`${e.name} ${muscleText(e)} ${EQUIPMENT[e.equipment]}`).includes(w))).sort((a, b) => m ? +b.primary.includes(m) - +a.primary.includes(m) : 0) }, [all, q, m, eq])
  const alts = near && !q && !m && !eq ? all.filter(e => near.alternatives.includes(e.id)) : []
  const R = (e: Exercise) => <button key={e.id} className="li" style={{ contentVisibility: 'auto', containIntrinsicSize: 'auto 72px' }} onClick={() => onPick(e)}><MuscleThumb main={e.primary} /><span className="flex-1 min-w-0"><span className="block font-semibold leading-snug">{e.name}</span><span className="block text-mut text-[.92rem] leading-snug mt-0.5">{muscleText(e)}, {EQUIPMENT[e.equipment].toLowerCase()}{e.custom ? ', vlastný' : ''}</span></span></button>
  return <>
    <div className="relative mb-3"><Search size={20} className="absolute left-4 top-[16px] text-mut" /><input className="field pl-12" style={{ borderRadius: 26 }} type="search" placeholder="Názov, sval alebo vybavenie" aria-label="Hľadať cvik" value={q} onChange={e => setQ(e.target.value)} /></div>
    <Chips label="Vybavenie" value={eq} onChange={setEq} items={[['', 'Všetko'] as const, ...(Object.entries(EQUIPMENT) as [Equipment, string][])]} />
    <select className="field mt-3 mb-3" aria-label="Sval" value={m} onChange={e => setM(e.target.value as MuscleId)}><option value="">Všetky svaly</option>{MUSCLES.map(([id, n]) => <option key={id} value={id}>{n}</option>)}</select>
    {alts.length > 0 && <><h3 className="mt-4 mb-1">Náhrada za {near!.name}</h3><div className="list mb-6">{alts.map(R)}</div></>}
    {found.length ? <><p className="text-mut text-[.9rem] mb-1">{found.length === all.length ? `${all.length} cvikov` : `Nájdené: ${found.length}`}</p><div className="list mb-5">{found.map(R)}</div></> : <p className="text-mut my-6">Taký cvik tu nie je. Pridaj si vlastný.</p>}
    <button className="btn w-full" onClick={() => setMake(true)}><Plus size={20} />Vlastný cvik</button>
    {make && <ExerciseForm name={q} onClose={() => setMake(false)} />}
  </>
}
export const ExercisePicker = ({ title, near, onPick, onClose }: { title: string; near?: Exercise; onPick: (e: Exercise) => void; onClose: () => void }) => <Sheet title={title} onClose={onClose}><div style={{ minHeight: '74dvh' }}><ExerciseList near={near} onPick={e => { onPick(e); onClose() }} /></div></Sheet>

export const ExerciseForm = ({ ex, name = '', onClose }: { ex?: Exercise; name?: string; onClose: () => void }) => {
  const [f, set] = useState({ name: ex?.name ?? name, equipment: ex?.equipment ?? 'dumbbell' as Equipment, measure: ex?.measure ?? 'wr' as Measure, sides: ex?.sides ?? 1 as 1 | 2, increment_kg: ex?.increment_kg ?? 2.5, technique: ex?.technique ?? '', prim: ex?.primary ?? [] as MuscleId[], sec: ex?.secondary ?? [] as MuscleId[] }), ok = f.name.trim() && f.prim.length
  const cycle = (m: MuscleId) => set(p => p.prim.includes(m) ? { ...p, prim: p.prim.filter(x => x !== m), sec: [...p.sec, m] } : p.sec.includes(m) ? { ...p, sec: p.sec.filter(x => x !== m) } : { ...p, prim: [...p.prim, m] })
  const save = async () => { const id = ex?.id ?? uid(); await put('exercises', { id, name: f.name.trim().slice(0, 80), equipment: f.equipment, category: 'custom', measure: f.measure, sides: f.sides, increment_kg: f.increment_kg, technique: f.technique.slice(0, 1000), mistakes: ex?.mistakes.join('; ') ?? '', alternatives: '' }); await put('exercise_muscles', MUSCLES.map(([m]) => m).filter(m => f.prim.includes(m) || f.sec.includes(m)).map(m => ({ id: `${id}:${m}`, exercise_id: id, muscle_id: m, role: f.prim.includes(m) ? 'primary' : 'secondary' }))); if (ex) await remove('exercise_muscles', [...ex.primary, ...ex.secondary].filter(m => !f.prim.includes(m) && !f.sec.includes(m)).map(m => `${id}:${m}`)); onClose() }
  return <Sheet title={ex ? 'Upraviť cvik' : 'Vlastný cvik'} onClose={onClose} foot={<button className="btn btn-p w-full" disabled={!ok} onClick={save}>Uložiť cvik</button>}>
    <label className="block mb-3">Názov<input className="field mt-1.5" maxLength={80} value={f.name} onChange={e => set({ ...f, name: e.target.value })} /></label>
    <div className="grid grid-cols-2 gap-3 mb-3"><label>Vybavenie<select className="field mt-1.5" value={f.equipment} onChange={e => set({ ...f, equipment: e.target.value as Equipment })}>{Object.entries(EQUIPMENT).map(([k, n]) => <option key={k} value={k}>{n}</option>)}</select></label><label>Čo sa meria<select className="field mt-1.5" value={f.measure} onChange={e => set({ ...f, measure: e.target.value as Measure })}>{Object.entries(MEASURE).map(([k, n]) => <option key={k} value={k}>{n}</option>)}</select></label></div>
    <p className="mb-2">Svaly: prvé ťuknutie hlavný, druhé pomocný.</p><div className="flex flex-wrap gap-2 mb-4">{MUSCLES.map(([m, n]) => <button key={m} onClick={() => cycle(m)} aria-label={`${n}: ${f.prim.includes(m) ? 'hlavný' : f.sec.includes(m) ? 'pomocný' : 'nie'}`} className={`chip ${f.prim.includes(m) ? 'bg-acc text-on' : f.sec.includes(m) ? 'bg-s3' : 'text-mut'}`}>{n}{f.sec.includes(m) ? ' (pomocný)' : ''}</button>)}</div>
    <label className="flex items-center gap-3 mb-3 min-h-[44px]"><input type="checkbox" className="w-6 h-6" checked={f.sides === 2} onChange={e => set({ ...f, sides: e.target.checked ? 2 : 1 })} />Váha je na jednu ruku alebo nohu</label>
    <label className="block mb-3">Najmenšie zvýšenie váhy (kg)<input className="field mt-1.5" inputMode="decimal" defaultValue={String(f.increment_kg).replace('.', ',')} onChange={e => { const v = parseFloat(e.target.value.replace(',', '.')); if (v >= 0 && v <= 50) set({ ...f, increment_kg: v }) }} /></label>
    <label className="block">Technika (nepovinné)<textarea className="field mt-1.5" rows={3} maxLength={1000} value={f.technique} onChange={e => set({ ...f, technique: e.target.value })} /></label>
  </Sheet>
}
