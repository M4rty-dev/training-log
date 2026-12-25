import { Activity, Bike, Dumbbell, Footprints, Moon, Waves } from 'lucide-react'
import type { ReactNode } from 'react'
import type { Sport } from '../db/types'

export const SPORT: Record<Sport, string> = { strength: 'Posilňovanie', crossfit: 'CrossFit', stairs: 'Schody', swim: 'Plávanie', run: 'Beh', bike: 'Bicykel', walk: 'Chôdza', other: 'Iný šport', rest: 'Oddych' }
export const sportColor = (s: Sport) => `var(--${s})`
const own = (d: string) => (p: { size?: number }) => <svg width={p.size} height={p.size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d={d} /></svg>
const ICON: Record<Sport, (p: { size?: number; strokeWidth?: number }) => ReactNode> = {
  strength: p => <Dumbbell {...p} />, swim: p => <Waves {...p} />, bike: p => <Bike {...p} />, walk: p => <Footprints {...p} />, rest: p => <Moon {...p} />, other: p => <Activity {...p} />,
  crossfit: own('M8.2 9.5 7 5.6C6.6 4 7.6 3 9 3h6c1.4 0 2.4 1 2 2.6L15.8 9.5M12 8.5a6.3 6.3 0 0 1 4.3 10.9 1.8 1.8 0 0 1-1.3.6H9a1.8 1.8 0 0 1-1.3-.6A6.3 6.3 0 0 1 12 8.5z'),
  stairs: own('M3 20h4.5v-4.5H12V11h4.5V6.5H21'),
  run: own('M15.5 4.5h.01M6.5 9.5 10 7l4 1.5-2.5 5 3.5 2.5-1 5M11.5 13.5 9.5 17H5M14 8.5l2 3h3'),
}
/** Kotúč so symbolom športu. Farba je rovnaká v pláne, kalendári aj grafoch. */
export const Badge = ({ sport, size = 40, off }: { sport: Sport; size?: number; off?: boolean }) => { const I = ICON[sport]; return <span className="bdg" aria-hidden style={{ width: size, height: size, ...(off ? { background: `color-mix(in srgb, ${sportColor(sport)} 20%, var(--s1))`, color: sportColor(sport) } : { background: sportColor(sport) }) }}><I size={Math.round(size * .56)} strokeWidth={2.2} /></span> }

export interface Seg { c: string; on: boolean }
/** Kotúč z čela: každý dielik je jeden tréning, plný znamená hotový. */
export const Plate = ({ segs, w = 11, children, className = '' }: { segs: Seg[]; w?: number; children?: ReactNode; className?: string }) => { const n = segs.length, r = 50 - w / 2, gap = n > 1 ? 1.6 : 0; return <span className={`plate ${className}`}><svg viewBox="0 0 100 100" aria-hidden>{n === 0 && <circle cx="50" cy="50" r={r} fill="none" stroke="var(--s2)" strokeWidth={w} />}{segs.map((s, i) => <circle key={i} cx="50" cy="50" r={r} fill="none" pathLength={100} strokeWidth={w} strokeDasharray={`${100 / n - gap} 100`} transform={`rotate(${-90 + 360 * i / n + gap * 1.8} 50 50)`} stroke={s.on ? s.c : `color-mix(in srgb, ${s.c} 26%, var(--s2))`} />)}</svg><span>{children}</span></span> }
