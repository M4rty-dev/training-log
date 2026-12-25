import { useLiveQuery } from 'dexie-react-hooks'
import { useMemo } from 'react'
import type { MuscleId } from '../data/muscles'
import { alive, db, getMeta, patch, setMeta } from '../db/db'
import { TARGETS, between, loads } from '../logic/analysis'
import { deloadTip, exerciseTips, type Change, type Tip } from '../logic/coach'
import { addDays, isoDay } from '../logic/dates'
import { useExercises, useHistory, useSettings } from './hooks'
import { toast } from './kit'

export const useTargets = () => { const own = useLiveQuery(async () => alive(await db.muscle_targets.toArray())); return useMemo(() => ({ ...TARGETS, ...Object.fromEntries((own ?? []).map(o => [o.id, [o.min_sets, o.max_sets]])) }) as Record<MuscleId, [number, number]>, [own]) }
export const applyChange = async (c: Change) => {
  if (c.kind === 'template') await patch('template_exercises', c.id, c.set)
  if (c.kind === 'swap') await patch('template_exercises', c.id, { exercise_id: c.exercise_id })
  if (c.kind === 'mode') await patch('user_settings', 'me', { mode: c.mode, mode_until: isoDay(addDays(new Date(), c.days - 1)) })
}
const drop = async (id: string) => setMeta('dismissed', [...((await getMeta<string[]>('dismissed')) ?? []), id].slice(-200))
/** Návrhy pre cviky v šablónach. Bez šablóny = všetky šablóny v pláne. */
export const useTips = (template_id?: string): Tip[] | undefined => {
  const hist = useHistory(), { get } = useExercises(), targets = useTargets(), s = useSettings(), own = useLiveQuery(async () => ({ t: alive(await db.template_exercises.toArray()), gone: (await getMeta<string[]>('dismissed')) ?? [], tired: alive(await db.checkins.where('id').above(isoDay(addDays(new Date(), -5))).toArray()).filter(c => (c.energy ?? 5) <= 2 || (c.soreness ?? 1) >= 4).length >= 2 }))
  return useMemo(() => { if (!hist || !own) return undefined; const now = new Date(), c = { hist, get, targets, now, week: loads(between(hist, addDays(now, -7), addDays(now, 1)), get, s.indirect_pct / 100) }, t = own.t.filter(x => !template_id || x.template_id === template_id), seen = new Set<string>(), d = deloadTip(own.t.map(x => x.exercise_id), c, own.tired); return [...(d ? [d] : []), ...t.flatMap(x => { if (seen.has(x.exercise_id)) return []; seen.add(x.exercise_id); return exerciseTips(x, c) })].filter(x => !own.gone.includes(x.id)) }, [hist, own, get, targets, s.indirect_pct, template_id])
}
export const TipCard = ({ t }: { t: Tip }) => <section className="card mb-3"><h3 className="text-[1.12rem]">{t.title}</h3><p className="text-mut text-[.96rem] mt-1.5">{t.why}</p><div className="flex flex-wrap gap-2 mt-3.5">{t.change && <button className="btn btn-p btn-s flex-1" style={{ minHeight: 48 }} onClick={async () => { await applyChange(t.change!); await drop(t.id); toast('Zmenené v pláne') }}>{t.label}</button>}<button className={t.change ? 'btn btn-t px-4' : 'btn btn-s'} onClick={() => drop(t.id)}>{t.change ? 'Nie' : 'Rozumiem'}</button></div></section>
