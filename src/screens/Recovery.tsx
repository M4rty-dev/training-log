import { useLiveQuery } from 'dexie-react-hooks'
import { useMemo } from 'react'
import { alive, db, patch, put } from '../db/db'
import type { Checkin } from '../db/types'
import { points } from '../logic/analysis'
import { falling } from '../logic/coach'
import { addDays, isoDay } from '../logic/dates'
import { num, parseNum } from '../logic/format'
import { MODES, modeOf } from '../logic/modes'
import { verdict } from '../logic/recovery'
import { Chart } from '../ui/Chart'
import { go, useExercises, useHistory, useSettings } from '../ui/hooks'
import { Page, Row, toast } from '../ui/kit'

const useVerdict = () => {
  const hist = useHistory(), { get } = useExercises(), day = isoDay(new Date()), d = useLiveQuery(async () => ({ c: (await db.checkins.get(day)), w: await db.watch_days.get(day), past: alive(await db.watch_days.where('id').between(isoDay(addDays(new Date(), -29)), day).toArray()) }), [day])
  return useMemo(() => { if (!hist || !d) return undefined; const ids = new Set(hist.slice(0, 10).flatMap(f => f.items.map(i => i.we.exercise_id))), down = [...ids].filter(i => falling(points(i, hist, get))).length, c = d.c?.deleted ? undefined : d.c; return { c, w: d.w, v: verdict(c, d.w, d.past, hist.slice(0, 15).map(f => f.session), down) } }, [hist, d, get])
}
/** Krátke zhrnutie na Domove a v príprave tréningu */
export const Ready = () => { const r = useVerdict(); if (!r) return null; const { v } = r, bad = v.signals.filter(s => s.bad); return <div className="list mb-6"><Row title={v.title} sub={v.level === 'unknown' ? 'Zapísať spánok, energiu a únavu' : v.level === 'pain' ? v.text : bad.length ? bad.map(b => b.text).join(', ') : v.text} onClick={() => go('regeneracia')} lead={<span className="flex-none w-3 h-3 rounded-full" style={{ background: v.level === 'plan' ? 'var(--ok)' : v.level === 'unknown' ? 'var(--s3)' : v.level === 'hold' ? 'var(--gold)' : 'var(--bad)' }} />} /></div> }

const Q: [keyof Checkin, string, string, string][] = [['sleep_q', 'Kvalita spánku', 'zlá', 'výborná'], ['energy', 'Energia', 'žiadna', 'plno'], ['soreness', 'Únava svalov', 'žiadna', 'veľká'], ['stress', 'Stres', 'žiadny', 'veľký'], ['motivation', 'Chuť trénovať', 'žiadna', 'veľká']]
export const Recovery = () => {
  const r = useVerdict(), s = useSettings(), day = isoDay(new Date()), hist = useLiveQuery(async () => alive(await db.checkins.where('id').aboveOrEqual(isoDay(addDays(new Date(), -29))).toArray())) ?? []; if (!r) return null
  const { c, w, v } = r, blank = { id: day, sleep_h: null, sleep_q: null, energy: null, soreness: null, stress: null, motivation: null, resting_hr: null, hrv: null, pain: '', note: '' }, set = (f: Partial<Checkin>) => put('checkins', { ...blank, ...c, ...f }), mode = modeOf(s)
  const N = ({ k, label, max, ph }: { k: 'sleep_h' | 'resting_hr' | 'hrv'; label: string; max: number; ph?: string }) => <label className="block">{label}<input key={c?.id ?? 'new'} className="field mt-1 num" inputMode="decimal" placeholder={ph} defaultValue={num(c?.[k])} onBlur={e => { const x = parseNum(e.target.value), y = x !== null && x >= 0 && x <= max ? k === 'sleep_h' ? Math.round(x * 10) / 10 : Math.round(x) : null; if (y !== (c?.[k] ?? null)) void set({ [k]: y }) }} /></label>
  return <Page title="Regenerácia" backTo="">
    <section className="card mb-5"><h2>{v.title}</h2><p className="mt-1">{v.text}</p>{v.signals.length > 0 && <ul className="mt-3 mb-0 pl-0 list-none grid gap-1.5">{v.signals.map(x => <li key={x.text} className="flex gap-2.5 items-baseline"><span className="flex-none w-2.5 h-2.5 rounded-full" style={{ background: x.bad ? 'var(--bad)' : 'var(--ok)' }} /><span className={x.bad ? '' : 'text-mut'}>{x.text}</span></li>)}</ul>}
      {(v.level === 'less' || v.level === 'hold') && mode !== 'recovery' && <button className="btn w-full mt-4" onClick={async () => { await patch('user_settings', 'me', { mode: 'recovery', mode_until: day }); toast('Dnešný tréning bude kratší') }}>Dnes polovica sérií</button>}{mode !== 'hybrid' && <p className="text-mut mt-3">Beží režim {MODES[mode].name}. <button className="text-acc font-semibold" onClick={() => patch('user_settings', 'me', { mode: 'hybrid', mode_until: null })}>Vypnúť</button></p>}
      <p className="text-mut text-[.9rem] mt-3">Orientačné. Počítajú sa iba veci, ktoré si zapísal alebo namerali hodinky, a hodinky samé nerozhodujú. Nie je to lekárske hodnotenie.</p></section>
    <h2 className="mb-3">Dnes</h2><div className="grid grid-cols-3 gap-3 mb-4">{N({ k: "sleep_h", label: "Spánok (h)", max: 24, ph: w?.sleep_s ? num(w.sleep_s / 3600, 1) : undefined })}{N({ k: "resting_hr", label: "Pokojový tep", max: 150, ph: w?.resting_hr ? String(w.resting_hr) : undefined })}{N({ k: "hrv", label: "HRV (ms)", max: 300, ph: w?.hrv ? String(w.hrv) : undefined })}</div>
    {Q.map(([k, t, a, b]) => <div key={k} className="mb-4"><p className="mb-1.5 font-semibold">{t}</p><div className="grid grid-cols-5 gap-2" role="group" aria-label={t}>{[1, 2, 3, 4, 5].map(i => <button key={i} className="btn px-0 num" style={c?.[k] === i ? { background: 'var(--acc)', color: 'var(--on)' } : undefined} aria-pressed={c?.[k] === i} onClick={() => set({ [k]: c?.[k] === i ? null : i })}>{i}</button>)}</div><div className="flex justify-between text-mut text-[.88rem] mt-1"><span>{a}</span><span>{b}</span></div></div>)}
    <label className="block mb-6">Bolí ťa niečo?<input key={'p' + (c?.id ?? '')} className="field mt-1" maxLength={200} placeholder="Napríklad pravé rameno pri tlaku" defaultValue={c?.pain ?? ''} onBlur={e => { if (e.target.value.trim() !== (c?.pain ?? '')) void set({ pain: e.target.value.trim() }) }} /></label>
    {hist.length >= 3 && <><h2 className="mb-2">Energia za 30 dní</h2><div className="card"><Chart range={undefined} data={hist.map(h => ({ label: `${+h.id.slice(8)}. ${+h.id.slice(5, 7)}.`, v: h.energy, sub: h.sleep_h ? `spánok ${num(h.sleep_h)} h` : undefined }))} /></div></>}
  </Page>
}
