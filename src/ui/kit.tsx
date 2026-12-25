import { ChevronLeft, ChevronRight, TriangleAlert, X } from 'lucide-react'
import { Component, useEffect, useRef, useState, type ReactNode } from 'react'
import { back, takeDir } from './hooks'

/* ---------- Obrazovka ---------- */
/** Veľký nadpis, ktorý sa pri posúvaní zmenší do lišty. tone = farba svetla navrchu. */
export const Page = ({ title, backTo, right, tone, sub, children }: { title: string; backTo?: string; right?: ReactNode; tone?: string; sub?: ReactNode; children: ReactNode }) => {
  const [d] = useState(takeDir), h = useRef<HTMLHeadingElement>(null), bar = useRef<HTMLDivElement>(null), [min, setMin] = useState(false), sub1 = backTo !== undefined
  useEffect(() => { const f = () => setMin(h.current!.getBoundingClientRect().bottom < bar.current!.offsetHeight - (sub1 ? 4 : 30)); f(); addEventListener('scroll', f, { passive: true }); return () => removeEventListener('scroll', f) }, [sub1])
  return <div className="page" style={tone ? { '--tone': tone } as React.CSSProperties : undefined}>{tone && <div className="glow" aria-hidden />}
    <div ref={bar} className={`bar ${min ? 'bar-on' : ''}`}>{sub1 && <button className="icb" aria-label="Späť" onClick={() => back(backTo)}><ChevronLeft size={27} /></button>}<b className="truncate" aria-hidden>{title}</b><span className="ml-auto flex items-center pr-1">{right}</span></div>
    <div className={`relative ${d && 'go-' + d}`}><h1 ref={h} style={{ marginTop: sub1 ? 4 : -45, paddingRight: sub1 || !right ? 0 : 60 }}>{title}</h1>{sub && <div className="text-mut mt-1.5">{sub}</div>}<div className="h-5" />{children}</div></div>
}
export const Sec = ({ title, right, more, moreText = 'Všetko', children, className = '' }: { title: ReactNode; right?: ReactNode; more?: () => void; moreText?: string; children: ReactNode; className?: string }) => <section className={`sec ${className}`}><header><h2>{title}</h2>{right}{more && <button className="flex items-center text-mut font-semibold text-[.95rem] min-h-[44px] -my-2 -mr-1" onClick={more}>{moreText}<ChevronRight size={18} /></button>}</header>{children}</section>
/** Kým sa číta databáza. Ukáže sa až po chvíli, aby pri bežnom otvorení nebliklo. */
export const Skel = ({ back: b }: { back?: boolean }) => <div className="page late" aria-busy="true" aria-label="Načítava sa"><div style={{ height: b ? 'calc(58px + var(--top))' : 'calc(12px + var(--top))' }} /><div className="skl w-[55%] h-9 mb-8" /><div className="skl h-44 mb-4" /><div className="skl h-16 mb-3" /><div className="skl h-16 mb-3" /><div className="skl h-16" /></div>
export const Note = ({ children }: { children: ReactNode }) => <p className="text-mut text-[.9rem] leading-relaxed mt-6">{children}</p>

/* ---------- Čísla ---------- */
export const Metric = ({ v, u, l, size = 34, tone, sub }: { v: ReactNode; u?: ReactNode; l: ReactNode; size?: number; tone?: string; sub?: ReactNode }) => <div className="min-w-0"><span className="big block whitespace-nowrap" style={{ fontSize: size, color: tone }}>{v}{u && <small>{u}</small>}</span><span className="block text-mut text-[.88rem] leading-tight mt-1.5">{l}</span>{sub && <span className="block text-[.86rem] leading-tight mt-0.5">{sub}</span>}</div>
export const Metrics = ({ items, cols = 3 }: { items: (false | null | undefined | 0 | '' | [ReactNode, ReactNode, ReactNode?])[]; cols?: number }) => { const a = items.filter(x => !!x) as [ReactNode, ReactNode, ReactNode?][]; const n = Math.min(cols, a.length === 4 ? 2 : a.length), len = Math.max(1, ...a.map(([v, , u]) => typeof v === 'object' ? 5 : String(v).length + (typeof u === 'string' ? u.length * .6 : 0))), size = Math.min(32, Math.round((n >= 3 ? 250 : n === 2 ? 370 : 600) / len)); return a.length ? <div className="grid gap-x-4 gap-y-5" style={{ gridTemplateColumns: `repeat(${n}, minmax(0, 1fr))` }}>{a.map(([v, l, u], i) => <Metric key={i} v={v} l={l} u={u} size={size} />)}</div> : null }
/** Zmena: šípka a farba podľa toho, či je dobrá */
export const Delta = ({ v, text, low }: { v: number; text: string; low?: boolean }) => <span className="num" style={{ color: v === 0 ? 'var(--mut)' : (v > 0) !== !!low ? 'var(--ok)' : 'var(--mut)' }}>{v > 0 ? '+' : v < 0 ? '−' : ''}{text}</span>
export const Meter = ({ v, c = 'var(--data)', band }: { v: number; c?: string; band?: [number, number] }) => <span className="mtr">{band && <span style={{ left: `${band[0] * 100}%`, width: `${(band[1] - band[0]) * 100}%`, background: 'color-mix(in srgb, var(--ok) 38%, transparent)' }} />}<span style={{ width: `${Math.min(1, v) * 100}%`, background: c }} /></span>

/* ---------- Riadky a ovládanie ---------- */
/** Ikona pred riadkom, vždy rovnako široká, aby názvy stáli pod sebou */
export const Lead = ({ children }: { children: ReactNode }) => <span className="grid place-items-center flex-none" style={{ width: 28 }}>{children}</span>
export const Row = ({ title, sub, right, onClick, lead }: { title: ReactNode; sub?: ReactNode; right?: ReactNode; onClick?: () => void; lead?: ReactNode }) => { const c = <>{lead}<span className="flex-1 min-w-0"><span className="block font-semibold leading-snug">{title}</span>{sub && <span className="block text-mut text-[.92rem] leading-snug mt-0.5">{sub}</span>}</span>{right ?? (onClick && <ChevronRight size={19} className="text-mut flex-none" />)}</>; return onClick ? <button className="li" onClick={onClick}>{c}</button> : <div className="li">{c}</div> }
export const Toggle = ({ title, sub, on, set }: { title: string; sub?: string; on: boolean; set: (v: boolean) => void }) => <button className="li" role="switch" aria-checked={on} onClick={() => set(!on)}><span className="flex-1"><span className="block font-semibold">{title}</span>{sub && <span className="block text-mut text-[.92rem] leading-snug">{sub}</span>}</span><span className="sw" /></button>
export const Stepper = ({ label, value, set, step = 1, min = 0, max = 999, fmt = String }: { label: string; value: number; set: (v: number) => void; step?: number; min?: number; max?: number; fmt?: (v: number) => string }) => <div className="flex items-center gap-1.5 py-2"><span className="flex-1 min-w-0 leading-snug">{label}</span><button className="icb bg-s2 text-[1.3rem]" aria-label={`${label}: menej`} disabled={value <= min} onClick={() => set(Math.max(min, +(value - step).toFixed(2)))}>−</button><span className="num text-[1.15rem] min-w-[4em] text-center">{fmt(value)}</span><button className="icb bg-s2 text-[1.3rem]" aria-label={`${label}: viac`} disabled={value >= max} onClick={() => set(Math.min(max, +(value + step).toFixed(2)))}>+</button></div>
export const Seg = <T extends string>({ value, onChange, items, label }: { value: T; onChange: (v: T) => void; items: readonly (readonly [T, string])[]; label: string }) => <div className="seg" role="group" aria-label={label}>{items.map(([k, t]) => <button key={k} aria-pressed={k === value} onClick={() => onChange(k)}>{t}</button>)}</div>
export const Chips = <T extends string>({ value, onChange, items, label }: { value: T; onChange: (v: T) => void; items: readonly (readonly [T, string])[]; label: string }) => <div className="hs" role="group" aria-label={label}>{items.map(([k, t]) => <button key={k} className="chip" aria-pressed={k === value} onClick={() => onChange(k)}>{t}</button>)}</div>

/* ---------- Hárky a hlásenia ---------- */
/** Zavrie sa krížikom, ťuknutím vedľa alebo potiahnutím hlavičky dole. Nad klávesnicou sa posunie sám (--kb). */
export const Sheet = ({ title, onClose, children, foot }: { title: string; onClose: () => void; children: ReactNode; foot?: ReactNode }) => {
  const r = useRef<HTMLDialogElement>(null), y = useRef<number | null>(null)
  useEffect(() => { const d = r.current!; if (!d.open) d.showModal(); return () => d.close() }, [])
  const move = (v: number, slow = false) => { const s = r.current!.style; s.transition = slow ? 'transform .25s' : ''; s.transform = v > 0 ? `translateY(${v}px)` : '' }
  return <dialog ref={r} className="sheet" aria-label={title} onCancel={e => { e.preventDefault(); onClose() }} onClick={e => { if (e.target === r.current) onClose() }}>
    <div className="grab" onPointerDown={e => { if ((e.target as Element).closest('button')) return; y.current = e.clientY; e.currentTarget.setPointerCapture(e.pointerId) }} onPointerMove={e => { if (y.current !== null) move(e.clientY - y.current) }} onPointerUp={e => { if (y.current === null) return; const d = e.clientY - y.current; y.current = null; if (d > 110) onClose(); else move(0, true) }} onPointerCancel={() => { y.current = null; move(0, true) }}><div className="flex items-center gap-2"><h2 className="flex-1 min-w-0" tabIndex={-1} autoFocus style={{ outline: 'none' }}>{title}</h2><button className="icb" onClick={onClose} aria-label="Zavrieť"><X size={22} /></button></div></div>
    <div className="overflow-y-auto overscroll-contain px-[22px] pt-1 pb-5 min-h-0">{children}</div>
    <div className={foot ? 'px-[22px] pt-3' : ''} style={{ paddingBottom: 'calc(16px + max(0px, var(--bot) - var(--kb)))' }}>{foot}</div>
  </dialog>
}
export const Confirm = ({ title, text, yes, safe, onYes, onClose }: { title: string; text: string; yes: string; safe?: boolean; onYes: () => void; onClose: () => void }) => <Sheet title={title} onClose={onClose} foot={<div className="grid grid-cols-2 gap-3"><button className="btn" onClick={onClose}>Nechať tak</button><button className={safe ? 'btn btn-p' : 'btn btn-d'} onClick={() => { onYes(); onClose() }}>{yes}</button></div>}><p className="text-mut">{text}</p></Sheet>
let show: (t: string) => void = () => {}
export const toast = (t: string) => show(t)
export const Toaster = () => { const [t, set] = useState(''); useEffect(() => { let id = 0; show = x => { set(x); clearTimeout(id); id = window.setTimeout(() => set(''), 3200) } }, []); return <div role="status" className="fixed inset-x-0 z-50 flex justify-center px-6 pointer-events-none" style={{ bottom: 'calc(104px + var(--bot))' }}>{t && <span className="bg-ink text-bg font-semibold rounded-full px-5 py-3 text-center" style={{ animation: 'dim .2s' }}>{t}</span>}</div> }
/** Prázdny stav: prázdny kotúč, čo tu bude a čo s tým spraviť */
export const Empty = ({ children, action, icon }: { children: ReactNode; action?: ReactNode; icon?: ReactNode }) => <div className="grid justify-items-center text-center py-10 px-3"><span className="grid place-items-center rounded-full mb-5 text-mut" style={{ width: 92, height: 92, border: '9px solid var(--s1)' }}>{icon ?? <span className="rounded-full" style={{ width: 16, height: 16, background: 'var(--s2)' }} />}</span><p className="text-mut max-w-[30ch]">{children}</p>{action && <div className="mt-5 w-full max-w-[320px]">{action}</div>}</div>
/** Keď spadne jedna obrazovka, ostatné fungujú ďalej. */
export class Guard extends Component<{ children: ReactNode }, { err: string }> {
  state = { err: '' }
  static getDerivedStateFromError(e: Error) { return { err: e?.message || 'chyba' } }
  render() { return this.state.err ? <Page title="Toto sa nepodarilo" ><div className="grid justify-items-center text-center py-8"><TriangleAlert size={44} className="text-gold mb-4" /><p className="text-mut max-w-[32ch]">Obrazovka spadla, dáta sú v poriadku. Skús ju otvoriť znova.</p><button className="btn btn-p mt-5" onClick={() => location.reload()}>Otvoriť znova</button><p className="text-mut text-[.85rem] mt-5 break-words">{this.state.err}</p></div></Page> : this.props.children }
}
