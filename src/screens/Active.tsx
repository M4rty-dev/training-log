import { ChevronDown, Ellipsis } from 'lucide-react'
import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useRef, useState } from 'react'
import { db, patch, setMeta } from '../db/db'
import type { Rest } from '../db/types'
import { activeSession, discardSession, finishSession, itemsOf, setsOf, shiftRest, stopRest } from '../db/workout'
import { clock } from '../logic/dates'
import { num, plural } from '../logic/format'
import { restLeft } from '../logic/training'
import { go, useExercises, useNow, useSettings } from '../ui/hooks'
import { Confirm, Sheet } from '../ui/kit'
import { SessionEditor } from '../ui/SessionEditor'
import { beep } from '../ui/sound'

export const useActive = () => useLiveQuery(async () => (await activeSession()) ?? null)
const Elapsed = ({ from }: { from: string }) => { const n = useNow(); return <span className="num">{clock((n - Date.parse(from)) / 1000)}</span> }

/** Čo príde po pauze: ďalšia neodškrtnutá séria, najprv toho istého cviku. */
const useNext = (id: string) => { const { get } = useExercises(), r = useLiveQuery(async () => { const a = await itemsOf(id), we = ((await db.meta.get('rest'))?.value as Rest | undefined)?.we_id, k = Math.max(0, a.findIndex(x => x.id === we)); for (const x of [...a.slice(k), ...a.slice(0, k)]) { const s = await setsOf(x.id), i = s.findIndex(y => !y.done); if (i >= 0) return { x, s: s[i], n: s.slice(0, i + 1).filter(y => y.type !== 'warmup').length, w: s[i].weight_kg ?? s.slice(0, i).reverse().find(y => y.type !== 'warmup' && y.weight_kg !== null)?.weight_kg ?? null } } return null }, [id]); return r === undefined ? '' : r === null ? 'Všetko hotové' : `${get(r.x.exercise_id).name}, ${r.s.type === 'warmup' ? 'rozcvička' : `${r.n}. séria`}${r.w ? `, ${num(r.w)} kg` : ''}` }
const RestBar = ({ id }: { id: string }) => {
  const next = useNext(id)
  const r = useLiveQuery(async () => (await db.meta.get('rest'))?.value as Rest | undefined), now = useNow(250), { sound } = useSettings(), left = r ? restLeft(r, now) : 0
  useEffect(() => { if (r && left <= 0 && !r.rang) { void setMeta('rest', { ...r, rang: true }); if (sound && left > -3 && !document.hidden) beep() } }, [r, left, sound])
  if (!r) return null; const over = left <= 0
  return <div className="dock" role="timer" aria-label="Pauza"><div className="glass rounded-[30px] overflow-hidden" style={{ maxWidth: 460 }}><div className="h-1 bg-s2"><div className="h-full" style={{ width: `${over ? 100 : Math.min(100, 100 * left / r.total)}%`, background: over ? 'var(--ok)' : 'var(--acc)', transition: 'width .25s linear' }} /></div>
    <div className="flex items-center gap-2 pl-5 pr-2.5 pt-2.5"><div className="flex-1 min-w-0"><span className="big" style={{ fontSize: 44, color: over ? 'var(--ok)' : undefined }}>{over ? clock(-left) : clock(left)}</span><span className="text-mut text-[.88rem] ml-2">{over ? 'po pauze' : 'pauza'}</span></div><button className="icb bg-s2 num text-[.95rem]" onClick={() => shiftRest(-15)} aria-label="Skrátiť o 15 sekúnd">−15</button><button className="icb bg-s2 num text-[.95rem]" onClick={() => shiftRest(15)} aria-label="Predĺžiť o 15 sekúnd">+15</button><button className="icb bg-s2 num text-[.95rem] max-[379px]:hidden" onClick={() => shiftRest(30)} aria-label="Predĺžiť o 30 sekúnd">+30</button><button className="btn btn-p btn-s" style={{ minHeight: 46 }} onClick={stopRest}>{over ? 'Ďalej' : 'Stop'}</button></div>{next ? <p className="px-5 pt-0.5 pb-3 mb-0 truncate text-[.93rem]"><span className="text-mut">Ďalej: </span>{next}</p> : <div className="h-3" />}</div></div>
}
const useWakeLock = (on: boolean) => useEffect(() => { if (!on || !('wakeLock' in navigator)) return; let l: WakeLockSentinel | null = null, dead = false; const f = async () => { if (!document.hidden && !dead) try { l = await navigator.wakeLock.request('screen') } catch { /* šetrenie batérie */ } }; void f(); document.addEventListener('visibilitychange', f); return () => { dead = true; document.removeEventListener('visibilitychange', f); void l?.release() } }, [on])

export const Active = () => {
  const s = useActive(), { wake_lock } = useSettings(), [ask, setAsk] = useState<'' | 'finish' | 'menu' | 'drop'>(''); useWakeLock(wake_lock && !!s)
  const open = useLiveQuery(async () => { if (!s) return { open: 0, done: 0, parts: [] }; const parts = await Promise.all((await itemsOf(s.id)).map(async x => { const y = await setsOf(x.id); return { id: x.id, n: y.length, d: y.filter(z => z.done).length } })), done = parts.reduce((a, x) => a + x.d, 0); return { open: parts.reduce((a, x) => a + x.n, 0) - done, done, parts } }, [s?.id])
  const leaving = useRef(false); useEffect(() => { if (s === null && !leaving.current) go('trening') }, [s]); if (!s) return null
  const finish = async () => { leaving.current = true; const ok = await finishSession(s.id); go(ok ? 'zaznam/' + s.id + '/hotovo' : 'trening') }
  return <><div className="sticky top-0 z-10" style={{ paddingTop: 'var(--top)', background: 'color-mix(in srgb, var(--bg) 84%, transparent)', backdropFilter: 'blur(24px)', WebkitBackdropFilter: 'blur(24px)' }}><div className="mx-auto max-w-[660px] flex items-center gap-1 pl-2 pr-3 py-2"><button className="icb" aria-label="Zmenšiť tréning" onClick={() => go('')}><ChevronDown size={26} /></button><div className="flex-1 min-w-0 leading-tight"><b className="block truncate">{s.title}</b><span className="text-mut text-[.92rem]"><Elapsed from={s.started_at} />{open ? `, ${open.done} z ${plural(open.done + open.open, 'série', 'sérií', 'sérií')}` : ''}</span></div><button className="icb" aria-label="Možnosti tréningu" onClick={() => setAsk('menu')}><Ellipsis size={24} /></button><button className="btn btn-p btn-s" onClick={() => open && (open.open || !open.done) ? setAsk('finish') : finish()}>Dokončiť</button></div>{open && open.parts.length > 0 && <div className="mx-auto max-w-[660px] flex gap-1 px-4 pb-2.5" aria-hidden>{open.parts.map(x => <span key={x.id} className="h-[4px] rounded-full bg-s2 overflow-hidden" style={{ flex: Math.max(1, x.n) }}><span className="block h-full rounded-full" style={{ width: `${x.n ? x.d / x.n * 100 : 0}%`, background: x.d === x.n ? 'var(--ok)' : 'var(--acc)', transition: 'width .3s' }} /></span>)}</div>}</div>
    <div className="mx-auto max-w-[660px] px-3 pt-3" style={{ paddingBottom: 'calc(190px + var(--bot))' }}><SessionEditor id={s.id} live startedAt={s.started_at} /></div><RestBar id={s.id} />
    {ask === 'finish' && <Confirm title="Dokončiť tréning?" text={open?.done ? `${plural(open.open, 'séria nie je odškrtnutá', 'série nie sú odškrtnuté', 'sérií nie je odškrtnutých')} a neuložia sa.` : 'Nie je odškrtnutá žiadna séria, preto sa nič neuloží.'} safe={!!open?.done} yes={open?.done ? 'Dokončiť' : 'Zahodiť'} onYes={finish} onClose={() => setAsk('')} />}
    {ask === 'drop' && <Confirm title="Zahodiť tréning?" text="Všetko, čo si v ňom zapísal, sa stratí." yes="Zahodiť" onYes={async () => { await discardSession(s.id); go('trening') }} onClose={() => setAsk('')} />}
    {ask === 'menu' && <Sheet title="Tréning" onClose={() => setAsk('')}><label className="block mb-3">Názov<input className="field mt-1" maxLength={60} defaultValue={s.title} onBlur={e => { const t = e.target.value.trim(); if (t) void patch('sessions', s.id, { title: t }) }} /></label><label className="block mb-4">Poznámka k tréningu<textarea className="field mt-1" rows={3} maxLength={2000} defaultValue={s.note} onBlur={e => patch('sessions', s.id, { note: e.target.value })} /></label><button className="btn btn-d w-full" onClick={() => setAsk('drop')}>Zahodiť tréning</button></Sheet>}</>
}
/** Pásik nad menu, kým tréning beží a si na inej obrazovke. */
export const MiniActive = () => { const s = useActive(), r = useLiveQuery(async () => (await db.meta.get('rest'))?.value as Rest | undefined), n = useNow(); if (!s) return null; const left = r ? restLeft(r, n) : 0; return <button className="flex items-center gap-3 pl-5 pr-4 min-h-[54px] rounded-[27px] bg-acc text-on text-left" onClick={() => go('aktivny')}><span className="flex-1 min-w-0 font-bold truncate">{s.title}</span><span className="num">{left > 0 ? `pauza ${clock(left)}` : clock((n - Date.parse(s.started_at)) / 1000)}</span><span className="font-semibold">Pokračovať</span></button> }
