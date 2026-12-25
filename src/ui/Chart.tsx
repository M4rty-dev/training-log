import { Suspense, lazy, useState, type ComponentProps, type ReactNode } from 'react'
import { addDays, dur, isoDay, weekStart } from '../logic/dates'
import type { Full } from './hooks'
import { kindOf, sportColor } from './sport'

export interface Dot { label: string; v: number | null; sub?: string; at?: string }
export interface Slice { name: string; v: number; c: string }
export interface Spoke { name: string; v: number }
/* knižnica grafov sa načíta až s prvým grafom, aby sa appka otvárala rýchlo */
const G = () => import('./graphs'), T = lazy(() => G().then(m => ({ default: m.Trend }))), V = lazy(() => G().then(m => ({ default: m.Versus }))), D = lazy(() => G().then(m => ({ default: m.Donut }))), W = lazy(() => G().then(m => ({ default: m.Web })))
const Wait = ({ h, children }: { h: number; children: ReactNode }) => <Suspense fallback={<div className="skl late" style={{ height: h }} />}>{children}</Suspense>
export const Chart = (p: ComponentProps<typeof T>) => <Wait h={p.height ?? 250}><T {...p} /></Wait>
export const Versus = (p: ComponentProps<typeof V>) => <Wait h={170}><V {...p} /></Wait>
export const Donut = (p: ComponentProps<typeof D>) => <Wait h={148}><D {...p} /></Wait>
export const Web = (p: ComponentProps<typeof W>) => <Wait h={250}><W {...p} /></Wait>

/** Malá čiara do riadku, bez osí */
export const Spark = ({ data, color = 'var(--data)', w = 76, h = 30, low }: { data: number[]; color?: string; w?: number; h?: number; low?: boolean }) => { if (data.length < 2) return <span style={{ width: w }} />; const a = Math.min(...data), b = Math.max(...data), x = (i: number) => 4 + i / (data.length - 1) * (w - 8), y = (v: number) => b === a ? h / 2 : 4 + (low ? v - a : b - v) / (b - a) * (h - 8); return <svg width={w} height={h} className="flex-none" aria-hidden><path d={'M' + data.map((v, i) => `${x(i).toFixed(1)} ${y(v).toFixed(1)}`).join('L')} fill="none" stroke={color} strokeWidth="2.2" strokeLinejoin="round" strokeLinecap="round" /><circle cx={x(data.length - 1)} cy={y(data.at(-1)!)} r="3.4" fill={color} /></svg> }

export interface Column { label: string; short: string; segs: Slice[] }
/** Skladané stĺpce. Ťuknutím vyberieš stĺpec, rozpis pod grafom je zároveň legenda. */
export const Stack = ({ data, fmt, extra, h = 130 }: { data: Column[]; fmt: (v: number) => string; extra?: (i: number) => ReactNode; h?: number }) => {
  const [at, set] = useState(data.length - 1), i = Math.min(at, data.length - 1), sum = (d: Column) => d.segs.reduce((a, x) => a + x.v, 0), top = Math.max(1, ...data.map(sum)), d = data[i], past = data.slice(0, -1).map(sum), avg = past.some(v => v) ? past.reduce((a, b) => a + b, 0) / past.length : 0
  return <div><div className="flex items-baseline gap-3"><span className="big" style={{ fontSize: 40 }}>{fmt(sum(d))}</span><span className="text-mut">{d.label}</span></div>
    <div className="relative flex gap-[6px] mt-4" role="group" aria-label="Stĺpce grafu">{avg > 0 && <span className="absolute inset-x-0 border-t border-dashed border-s3 pointer-events-none" style={{ top: h - avg / top * h }} aria-hidden />}{data.map((c, k) => <button key={k} className="flex-1 min-w-0" aria-pressed={k === i} aria-label={`${c.label}: ${fmt(sum(c))}`} onClick={() => set(k)}><span className="stk" style={{ height: h, opacity: k === i ? 1 : .48, transition: 'opacity .2s' }}>{c.segs.map(x => <span key={x.name} style={{ height: `calc(${x.v / top * 100}% - 2px)`, background: x.c }} />)}{!c.segs.length && <span style={{ height: 4, background: 'var(--s2)' }} />}</span><span className="relative block h-6 mt-2">{(k === i || (k % 3 === 0 && Math.abs(k - i) > 1)) && <span className={`absolute whitespace-nowrap text-[.76rem] font-semibold tabular-nums px-2 rounded-full leading-6 ${k === i ? 'bg-ink text-bg' : 'text-mut'}`} style={k > data.length - 2 ? { right: 0 } : k === 0 ? { left: 0, marginLeft: k === i ? 0 : -8 } : { left: '50%', transform: 'translateX(-50%)' }}>{c.short}</span>}</span></button>)}</div>
    <div className="flex flex-wrap gap-x-5 gap-y-1 mt-3 min-h-[1.5em]">{d.segs.map(x => <span key={x.name} className="flex items-center gap-2 text-[.93rem]"><span className="rounded-full" style={{ width: 10, height: 10, background: x.c }} />{x.name} <span className="num text-mut">{fmt(x.v)}</span></span>)}</div>{extra?.(i)}{avg > 0 && <p className="text-mut text-[.86rem] mt-2">Čiarkovane priemer {fmt(avg)}.</p>}</div>
}

/** Mapa dní: farba je šport, sýtosť dĺžka tréningu */
export const Heat = ({ hist, weeks = 22 }: { hist: Full[]; weeks?: number }) => {
  const today = isoDay(new Date()), from = addDays(weekStart(new Date()), -7 * (weeks - 1)), [sel, set] = useState<string | null>(null), by = new Map<string, Full[]>(), secs = (f: Full) => f.session.ended_at ? (Date.parse(f.session.ended_at) - Date.parse(f.session.started_at)) / 1000 : 0; for (const f of hist) { const k = isoDay(new Date(f.session.started_at)); by.set(k, [...(by.get(k) ?? []), f]) }
  const C = 14, G1 = 3, W1 = weeks * (C + G1) - G1, months = Array.from({ length: weeks }, (_, i) => addDays(from, i * 7)).map((d, i, a) => i > 0 && a[i - 1].getMonth() !== d.getMonth() ? [i, d.toLocaleDateString('sk-SK', { month: 'short' }).replace('.', '')] as const : null).filter(x => !!x), s = sel ? by.get(sel) : undefined, active = [...by.keys()].filter(k => k >= isoDay(from)).length
  return <div><svg viewBox={`0 0 ${W1} ${7 * (C + G1) + 16}`} className="w-full block" role="img" aria-label={`Dni s tréningom za ${weeks} týždňov: ${active}`} onClick={e => { const k = (e.target as Element).getAttribute('data-d'); set(k && by.has(k) ? k === sel ? null : k : null) }}>{months.map(([i, t]) => <text key={i} x={i * (C + G1)} y="10" fontSize="10" fill="var(--mut)" fontWeight="600">{t}</text>)}{Array.from({ length: weeks * 7 }, (_, i) => { const d = isoDay(addDays(from, i)); if (d > today) return null; const a = by.get(d), top = a?.reduce((p, q) => secs(q) > secs(p) ? q : p), m = a ? a.reduce((x, f) => x + secs(f), 0) / 60 : 0; return <rect key={d} data-d={d} x={Math.floor(i / 7) * (C + G1)} y={16 + i % 7 * (C + G1)} width={C} height={C} rx="4" fill={top ? `color-mix(in srgb, ${sportColor(kindOf(top.session))} ${m >= 60 ? 100 : m >= 35 ? 72 : 48}%, var(--s2))` : 'var(--s1)'} stroke={sel === d ? 'var(--ink)' : d === today ? 'var(--mut)' : 'none'} strokeWidth="1.6" /> })}</svg>
    <p className="text-[.93rem] mt-3 min-h-[1.5em]">{s ? <><b>{new Date(sel + 'T12:00').toLocaleDateString('sk-SK', { weekday: 'long', day: 'numeric', month: 'numeric' })}</b>, {s.map(f => `${f.session.title} ${dur(secs(f))}`).join(', ')}</> : <span className="text-mut">{active} dní s tréningom za {weeks} týždňov. Farba je šport, sýtejšia znamená dlhší tréning.</span>}</p></div>
}
