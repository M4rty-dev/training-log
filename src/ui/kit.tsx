import { ChevronLeft, ChevronRight, X } from 'lucide-react'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { back } from './hooks'

export const Sheet = ({ title, onClose, children, foot }: { title: string; onClose: () => void; children: ReactNode; foot?: ReactNode }) => {
  const r = useRef<HTMLDialogElement>(null)
  useEffect(() => { const d = r.current!; if (!d.open) d.showModal(); return () => d.close() }, [])
  return <dialog ref={r} className="sheet" aria-label={title} onCancel={e => { e.preventDefault(); onClose() }} onClick={e => { if (e.target === r.current) onClose() }}>
    <div className="flex items-center gap-2 pl-5 pr-2 pt-3 pb-1"><h2 className="flex-1 min-w-0" tabIndex={-1} autoFocus style={{ outline: 'none' }}>{title}</h2><button className="icb" onClick={onClose} aria-label="Zavrieť"><X size={22} /></button></div>
    <div className="overflow-y-auto overscroll-contain px-5 pt-2 pb-5 min-h-0">{children}</div>
    <div className={foot ? 'px-5 pt-3 border-t border-s2' : ''} style={{ paddingBottom: 'calc(16px + env(safe-area-inset-bottom))' }}>{foot}</div>
  </dialog>
}
export const Confirm = ({ title, text, yes, safe, onYes, onClose }: { title: string; text: string; yes: string; safe?: boolean; onYes: () => void; onClose: () => void }) => <Sheet title={title} onClose={onClose} foot={<div className="grid grid-cols-2 gap-3"><button className="btn" onClick={onClose}>Nechať tak</button><button className={safe ? 'btn btn-p' : 'btn btn-d'} onClick={() => { onYes(); onClose() }}>{yes}</button></div>}><p className="text-mut">{text}</p></Sheet>
export const Seg = <T extends string>({ value, onChange, items, label }: { value: T; onChange: (v: T) => void; items: readonly (readonly [T, string])[]; label: string }) => <div className="seg" role="group" aria-label={label}>{items.map(([k, t]) => <button key={k} aria-pressed={k === value} onClick={() => onChange(k)}>{t}</button>)}</div>
export const Page = ({ title, backTo, right, children }: { title: string; backTo?: string; right?: ReactNode; children: ReactNode }) => <div className="mx-auto max-w-[640px] px-4" style={{ paddingTop: 'calc(18px + env(safe-area-inset-top))', paddingBottom: 'calc(170px + env(safe-area-inset-bottom))' }}>
  <header className="flex items-center gap-1 mb-4 min-h-[44px]">{backTo !== undefined && <button className="icb -ml-3" aria-label="Späť" onClick={() => back(backTo)}><ChevronLeft size={26} /></button>}<h1 className="flex-1 min-w-0">{title}</h1>{right}</header>{children}</div>
export const Row = ({ title, sub, right, onClick, lead }: { title: ReactNode; sub?: ReactNode; right?: ReactNode; onClick?: () => void; lead?: ReactNode }) => { const c = <>{lead}<span className="flex-1 min-w-0"><span className="block font-semibold leading-snug">{title}</span>{sub && <span className="block text-mut text-[.92rem] leading-snug mt-0.5">{sub}</span>}</span>{right ?? (onClick && <ChevronRight size={20} className="text-mut flex-none" />)}</>; return onClick ? <button className="li" onClick={onClick}>{c}</button> : <div className="li">{c}</div> }
export const Toggle = ({ title, sub, on, set }: { title: string; sub?: string; on: boolean; set: (v: boolean) => void }) => <button className="li" role="switch" aria-checked={on} onClick={() => set(!on)}><span className="flex-1"><span className="block font-semibold">{title}</span>{sub && <span className="block text-mut text-[.92rem] leading-snug">{sub}</span>}</span><span className="sw" /></button>
export const Stepper = ({ label, value, set, step = 1, min = 0, max = 999, fmt = String }: { label: string; value: number; set: (v: number) => void; step?: number; min?: number; max?: number; fmt?: (v: number) => string }) => <div className="flex items-center gap-2 py-1.5"><span className="flex-1">{label}</span><button className="icb bg-s2 text-ink" aria-label={`${label}: menej`} disabled={value <= min} onClick={() => set(Math.max(min, +(value - step).toFixed(2)))}>−</button><span className="num w-[4.2em] text-center">{fmt(value)}</span><button className="icb bg-s2 text-ink" aria-label={`${label}: viac`} disabled={value >= max} onClick={() => set(Math.min(max, +(value + step).toFixed(2)))}>+</button></div>

let show: (t: string) => void = () => {}
export const toast = (t: string) => show(t)
export const Toaster = () => { const [t, set] = useState(''); useEffect(() => { let id = 0; show = x => { set(x); clearTimeout(id); id = window.setTimeout(() => set(''), 3200) } }, []); return <div role="status" className="fixed inset-x-0 z-50 flex justify-center px-6 pointer-events-none" style={{ bottom: 'calc(96px + env(safe-area-inset-bottom))' }}>{t && <span className="bg-ink text-bg font-semibold rounded-xl px-4 py-3">{t}</span>}</div> }
export const Empty = ({ children, action }: { children: ReactNode; action?: ReactNode }) => <div className="card"><p className="text-mut">{children}</p>{action && <div className="mt-4">{action}</div>}</div>
