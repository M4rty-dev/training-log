import { useState } from 'react'
import { num } from '../logic/format'

export interface Dot { label: string; v: number | null; sub?: string }
/** Graf jednej hodnoty. Prst na stĺpec alebo bod ukáže presné číslo, bez dotyku je vidno posledné. */
export const Chart = ({ data, unit = '', kind = 'line', range, low = false, fmt }: { data: Dot[]; unit?: string; kind?: 'line' | 'bar'; range?: [number, number]; low?: boolean; fmt?: (v: number) => string }) => {
  const [at, setAt] = useState<number | null>(null), ok = data.filter(d => d.v !== null), W = 340, H = 150, L = 38, B = 18, T = 8; if (!ok.length) return null
  const vs = ok.map(d => d.v!), hi0 = Math.max(...vs, range?.[1] ?? -Infinity), lo0 = kind === 'bar' ? 0 : Math.min(...vs), pad = kind === 'bar' ? 0 : Math.max((hi0 - lo0) * .15, hi0 * .02, .5), lo = kind === 'bar' ? 0 : Math.max(0, lo0 - pad), hi = hi0 + (kind === 'bar' ? hi0 * .05 || 1 : pad)
  const raw = (hi - lo) / 3, mag = 10 ** Math.floor(Math.log10(raw)), nice = [1, 2, 2.5, 5, 10].map(k => k * mag).find(k => k >= raw)!, ticks = Array.from({ length: 5 }, (_, k) => (Math.ceil(lo / nice) + k) * nice).filter(v => v <= hi)
  const y = (v: number) => { const t = (v - lo) / (hi - lo); return T + (low ? t : 1 - t) * (H - T - B) }, step = (W - L - 6) / data.length, x = (i: number) => L + step * (i + .5), last = data.findLastIndex(d => d.v !== null), i = at ?? last, d = data[i], f = fmt ?? ((v: number) => num(v, 1)), line = data.map((p, k) => p.v === null ? null : [x(k), y(p.v)]).filter(p => !!p)
  const pick = (e: React.PointerEvent<SVGSVGElement>) => { const r = e.currentTarget.getBoundingClientRect(), k = Math.floor(((e.clientX - r.left) / r.width * W - L) / step); if (k >= 0 && k < data.length && data[k].v !== null) setAt(k) }
  return <figure className="m-0"><figcaption className="flex items-baseline gap-2 min-h-[30px]"><span className="num text-[1.3rem]">{d.v === null ? '–' : f(d.v)}{unit && ' ' + unit}</span><span className="text-mut text-[.92rem]">{d.label}{d.sub ? `, ${d.sub}` : ''}</span></figcaption>
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full block touch-pan-y" role="img" aria-label={data.filter(p => p.v !== null).map(p => `${p.label}: ${f(p.v!)} ${unit}`).join('; ')} onPointerDown={pick} onPointerMove={e => { if (e.buttons || e.pointerType === 'mouse') pick(e) }}>
      {range && range[1] > 0 && <rect x={L} width={W - L} y={y(range[1])} height={Math.max(0, y(range[0]) - y(range[1]))} fill="var(--ok)" opacity=".16" />}
      {ticks.map((v, k) => <g key={k}><line x1={L} x2={W} y1={y(v)} y2={y(v)} stroke="var(--s2)" /><text x={L - 6} y={y(v) + 4} textAnchor="end" fontSize="11" fill="var(--mut)">{f(v)}</text></g>)}
      {kind === 'bar' ? data.map((p, k) => p.v ? <path key={k} d={`M${x(k) - Math.min(11, step * .38)} ${H - B}V${y(p.v) + 3}q0-3 3-3h${Math.min(22, step * .76) - 6}q3 0 3 3V${H - B}z`} fill="var(--acc)" opacity={at !== null && k !== i ? .5 : 1} /> : null)
        : <>{at !== null && <line x1={x(i)} x2={x(i)} y1={T} y2={H - B} stroke="var(--s3)" />}<path d={'M' + line.map(p => p.join(' ')).join('L')} fill="none" stroke="var(--acc)" strokeWidth="2.5" strokeLinejoin="round" />{(data.length <= 20 ? data.map((_, k) => k) : [i]).map(k => data[k].v !== null && <circle key={k} cx={x(k)} cy={y(data[k].v!)} r={k === i ? 5.5 : 3.5} fill="var(--acc)" stroke="var(--s1)" strokeWidth="2" />)}</>}
      <text x={L} y={H - 3} fontSize="11" fill="var(--mut)">{data[0].label}</text>{data.length > 1 && <text x={W - 2} y={H - 3} fontSize="11" textAnchor="end" fill="var(--mut)">{data.at(-1)!.label}</text>}
    </svg></figure>
}
