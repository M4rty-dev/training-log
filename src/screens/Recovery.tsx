import { useLiveQuery } from 'dexie-react-hooks'
import { useMemo } from 'react'
import { alive, db, patch, put } from '../db/db'
import type { Checkin, WatchDay } from '../db/types'
import { points } from '../logic/analysis'
import { falling } from '../logic/coach'
import { addDays, isoDay } from '../logic/dates'
import { num, parseNum } from '../logic/format'
import { MODES, modeOf } from '../logic/modes'
import { verdict, type Level } from '../logic/recovery'
import { Chart, Spark } from '../ui/Chart'
import { go, useExercises, useHistory, useSettings } from '../ui/hooks'
import { Metric, Note, Page, Sec, Skel, toast } from '../ui/kit'
import { Plate } from '../ui/sport'

const useVerdict = () => {
  const hist = useHistory(), { get } = useExercises(), day = isoDay(new Date()), d = useLiveQuery(async () => ({ c: (await db.checkins.get(day)), w: await db.watch_days.get(day), past: alive(await db.watch_days.where('id').between(isoDay(addDays(new Date(), -29)), day).toArray()) }), [day])
  return useMemo(() => { if (!hist || !d) return undefined; const ids = new Set(hist.slice(0, 10).flatMap(f => f.items.map(i => i.we.exercise_id))), down = [...ids].filter(i => falling(points(i, hist, get))).length, c = d.c?.deleted ? undefined : d.c; return { c, w: d.w, past: d.past, v: verdict(c, d.w, d.past, hist.slice(0, 15).map(f => f.session), down) } }, [hist, d, get])
}
const TONE: Record<Level, string> = { plan: 'var(--ok)', hold: 'var(--gold)', less: 'var(--fire)', rest: 'var(--bad)', pain: 'var(--bad)', unknown: 'var(--s3)' }
/** Každý dielik kruhu je jeden zapísaný alebo nameraný signál. Žiadne vymyslené percentá. */
const ring = (r: NonNullable<ReturnType<typeof useVerdict>>) => [...r.v.signals].sort((a, b) => +a.bad - +b.bad).map(s => ({ c: s.bad ? TONE[r.v.level === 'plan' ? 'hold' : r.v.level] : 'var(--ok)', on: true }))
const watch = (w?: WatchDay, c?: Checkin) => ([['sleep', c?.sleep_h ?? (w?.sleep_s ? w.sleep_s / 3600 : null), 'h', 'spánok'], ['rhr', c?.resting_hr ?? w?.resting_hr ?? null, '', 'pokojový tep'], ['hrv', c?.hrv ?? w?.hrv ?? null, 'ms', 'HRV']] as const).filter(x => x[1] !== null)

/** Krátke zhrnutie na Domove a v príprave tréningu */
export const Ready = () => { const r = useVerdict(); if (!r) return null; const { v } = r, bad = v.signals.filter(s => s.bad), m = watch(r.w, r.c); return <Sec title="Pripravenosť" more={() => go('regeneracia')} moreText={v.level === 'unknown' ? 'Zapísať' : 'Viac'}><button className="w-full text-left flex items-center gap-5" onClick={() => go('regeneracia')}><Plate segs={ring(r)} w={13} className="w-[74px]"><span className="num text-[1.05rem]">{v.signals.length ? `${v.signals.length - bad.length}/${v.signals.length}` : '?'}</span></Plate><span className="flex-1 min-w-0"><span className="block font-bold text-[1.2rem] leading-tight">{v.title}</span><span className="block text-mut text-[.94rem] leading-snug mt-1">{v.level === 'unknown' ? 'Zapíš spánok, energiu a únavu. Zaberie to pár ťuknutí.' : v.level === 'pain' ? v.text : bad.length ? bad.map(b => b.text).join(', ') : v.text}</span></span></button>{m.length > 0 && <div className="grid grid-cols-3 gap-4 mt-5">{m.map(([k, x, u, l]) => <Metric key={k} size={28} v={num(x!, k === 'sleep' ? 1 : 0)} u={u} l={l} />)}</div>}</Sec> }

const Q: [keyof Checkin, string, string, string][] = [['sleep_q', 'Kvalita spánku', 'zlá', 'výborná'], ['energy', 'Energia', 'žiadna', 'plno'], ['soreness', 'Únava svalov', 'žiadna', 'veľká'], ['stress', 'Stres', 'žiadny', 'veľký'], ['motivation', 'Chuť trénovať', 'žiadna', 'veľká']]
export const Recovery = () => {
  const r = useVerdict(), s = useSettings(), day = isoDay(new Date()), hist = useLiveQuery(async () => alive(await db.checkins.where('id').aboveOrEqual(isoDay(addDays(new Date(), -89))).toArray())) ?? []; if (!r) return <Skel back />
  const { c, w, v, past } = r, blank = { id: day, sleep_h: null, sleep_q: null, energy: null, soreness: null, stress: null, motivation: null, resting_hr: null, hrv: null, pain: '', note: '' }, set = (f: Partial<Checkin>) => put('checkins', { ...blank, ...c, ...f }), mode = modeOf(s), bad = v.signals.filter(x => x.bad).length
  const N = ({ k, label, max, ph }: { k: 'sleep_h' | 'resting_hr' | 'hrv'; label: string; max: number; ph?: string }) => <label className="block text-[.9rem] text-mut leading-tight">{label}<input key={c?.id ?? 'new'} className="field mt-1.5 num text-center text-ink text-[1.35rem] px-1" inputMode="decimal" placeholder={ph ?? '–'} defaultValue={num(c?.[k])} onBlur={e => { const x = parseNum(e.target.value), y = x !== null && x >= 0 && x <= max ? k === 'sleep_h' ? Math.round(x * 10) / 10 : Math.round(x) : null; if (y !== (c?.[k] ?? null)) void set({ [k]: y }) }} /></label>
  const T = ([['sleep_s', 'Spánok', 'h', (x: number) => num(x / 3600, 1), 'var(--run)'], ['resting_hr', 'Pokojový tep', '', (x: number) => num(x, 0), 'var(--crossfit)'], ['hrv', 'HRV', 'ms', (x: number) => num(x, 0), 'var(--swim)'], ['stress', 'Stres', '', (x: number) => num(x, 0), 'var(--stairs)']] as const).map(([k, t, u, f, col]) => ({ k, t, u, f, col, a: past.filter(d => d[k] !== null && d[k] !== undefined) })).filter(x => x.a.length > 2)
  return <Page title="Regenerácia" backTo="" tone={TONE[v.level]}>
    <section className="grid justify-items-center text-center"><Plate segs={ring(r)} w={9} className="w-[min(230px,62vw)]"><span className="big block" style={{ fontSize: 58 }}>{v.signals.length ? <>{v.signals.length - bad}<span className="text-mut">/{v.signals.length}</span></> : '?'}</span><span className="block text-mut text-[.86rem] mt-1">{v.signals.length ? 'signálov v poriadku' : 'zatiaľ bez údajov'}</span></Plate><h2 className="mt-6" style={{ fontSize: '1.7rem' }}>{v.title}</h2><p className="text-mut mt-2 max-w-[36ch]">{v.text}</p>
      {(v.level === 'less' || v.level === 'hold') && mode !== 'recovery' && <button className="btn btn-p mt-3" onClick={async () => { await patch('user_settings', 'me', { mode: 'recovery', mode_until: day }); toast('Dnešný tréning bude kratší') }}>Dnes polovica sérií</button>}{mode !== 'hybrid' && <p className="text-mut mt-3">Beží režim {MODES[mode].name}. <button className="text-ink font-semibold underline underline-offset-4" onClick={() => patch('user_settings', 'me', { mode: 'hybrid', mode_until: null })}>Vypnúť</button></p>}</section>
    {v.signals.length > 0 && <div className="list mt-6 border-t border-line">{v.signals.map(x => <div key={x.text} className="li" style={{ minHeight: 48 }}><span className="flex-none w-2.5 h-2.5 rounded-full" style={{ background: x.bad ? TONE[v.level === 'plan' ? 'hold' : v.level] : 'var(--ok)' }} /><span className={x.bad ? 'font-semibold' : 'text-mut'}>{x.text}</span></div>)}</div>}
    <Sec title="Ako sa dnes cítiš"><div className="grid gap-6">{Q.map(([k, t, a, b]) => <div key={k}><div className="flex items-baseline mb-2"><p className="flex-1 mb-0 font-semibold">{t}</p><span className="text-mut text-[.86rem]">{a} až {b}</span></div><div className="flex gap-1.5" role="group" aria-label={t}>{[1, 2, 3, 4, 5].map(i => <button key={i} className="flex-1 min-h-[50px] rounded-2xl num text-[1.25rem]" style={{ background: c?.[k] === i ? 'var(--acc)' : 'var(--s1)', color: c?.[k] === i ? 'var(--on)' : 'var(--mut)' }} aria-pressed={c?.[k] === i} onClick={() => set({ [k]: c?.[k] === i ? null : i })}>{i}</button>)}</div></div>)}</div>
      <div className="grid grid-cols-3 gap-2.5 mt-7">{N({ k: 'sleep_h', label: 'Spánok (h)', max: 24, ph: w?.sleep_s ? num(w.sleep_s / 3600, 1) : undefined })}{N({ k: 'resting_hr', label: 'Pokojový tep', max: 150, ph: w?.resting_hr ? String(w.resting_hr) : undefined })}{N({ k: 'hrv', label: 'HRV (ms)', max: 300, ph: w?.hrv ? String(w.hrv) : undefined })}</div>
      <label className="block mt-5">Bolí ťa niečo?<input key={'p' + (c?.id ?? '')} className="field mt-1.5" maxLength={200} placeholder="Napríklad pravé rameno pri tlaku" defaultValue={c?.pain ?? ''} onBlur={e => { if (e.target.value.trim() !== (c?.pain ?? '')) void set({ pain: e.target.value.trim() }) }} /></label></Sec>
    {T.length > 0 && <Sec title="Z hodiniek, 30 dní" more={() => go('garmin')} moreText="Garmin"><div className="list">{T.map(x => { const l = x.a.at(-1)![x.k] as number; return <div key={x.k} className="li"><span className="flex-1 font-semibold">{x.t}</span><Spark data={x.a.map(d => d[x.k] as number)} color={x.col} w={104} h={34} /><span className="num text-[1.25rem] text-right" style={{ minWidth: 72 }}>{x.f(l)}{x.u && ' ' + x.u}</span></div> })}</div></Sec>}
    {hist.filter(h => h.energy).length >= 3 && <Sec title="Energia"><Chart color="var(--ok)" data={hist.map(h => ({ at: h.id + 'T12:00', label: `${+h.id.slice(8)}. ${+h.id.slice(5, 7)}.`, v: h.energy, sub: h.sleep_h ? `spánok ${num(h.sleep_h)} h` : undefined }))} /></Sec>}
    <Note>Orientačné. Počítajú sa iba veci, ktoré si zapísal alebo namerali hodinky, a hodinky samé nerozhodujú. Nie je to lekárske hodnotenie.</Note>
  </Page>
}
