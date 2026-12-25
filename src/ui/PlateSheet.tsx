import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { db } from '../db/db'
import { num, parseNum } from '../logic/format'
import { DEFAULT_PLATES, loadBar, parsePlates } from '../logic/plates'
import { useSettings } from './hooks'
import { Sheet, Stepper } from './kit'

const LOOK: Record<string, [string, number]> = { 25: ['#e5483d', 92], 20: ['#2f7df0', 92], 15: ['#f2b61f', 80], 10: ['#28a45f', 66], 5: ['#d7dce3', 50], 2.5: ['#e5483d', 40], 1.25: ['#a4abb6', 32] }
export const PlateSheet = ({ weight, onClose }: { weight: number | null; onClose: () => void }) => {
  const s = useSettings(), gym = useLiveQuery(async () => s.gym_id ? await db.gyms.get(s.gym_id) : undefined, [s.gym_id]), [w, setW] = useState(weight ? num(weight) : '60'), [bar, setBar] = useState<number | null>(null), [pl, setPl] = useState<string | null>(null)
  const b = bar ?? gym?.bar_kg ?? 20, text = pl ?? (gym?.plates || DEFAULT_PLATES), n = parseNum(w), plates = parsePlates(text), r = n && n <= 600 ? loadBar(n, b, plates) : null; let x = 58
  return <Sheet title="Kotúče na činku" onClose={onClose}>
    <label className="block mb-2">Celková váha (kg)<input className="field mt-1 num text-[1.4rem]" inputMode="decimal" value={w} onChange={e => setW(e.target.value)} onFocus={e => e.target.select()} /></label><Stepper label="Os" value={b} step={2.5} min={0} max={30} fmt={v => num(v) + ' kg'} set={setBar} />
    {r && <div className="card my-3"><svg viewBox="0 0 320 110" className="w-full" role="img" aria-label={`Na každú stranu ${r.side.map(k => num(k)).join(', ') || 'nič'}`}><rect x="0" y="50" width="46" height="10" fill="var(--s3)" /><rect x="46" y="42" width="8" height="26" rx="2" fill="var(--mut)" /><rect x="54" y="47" width="250" height="16" rx="3" fill="var(--s3)" />{r.side.map((k, i) => { const [c, h] = LOOK[k] ?? ['#a4abb6', 60], wd = k >= 10 ? 26 : 22, el = <g key={i}><rect x={x} y={55 - h / 2} width={wd} height={h} rx="5" fill={c} /><text x={x + wd / 2} y="59" textAnchor="middle" fontSize="12" fontWeight="700" fill={k === 20 || k === 25 || k === 2.5 ? '#fff' : '#111'}>{num(k)}</text></g>; x += wd + 3; return el })}</svg>
      <p className="font-semibold">{r.side.length ? `Na každú stranu: ${r.side.map(k => num(k)).join(' + ')} kg` : 'Iba os'}</p><p className={r.exact ? 'text-mut' : 'text-gold'}>{r.exact ? `Spolu ${num(r.total)} kg` : `Presne to nejde. Najbližšie je ${num(r.total)} kg.`}</p></div>}
    <label className="block">Kotúče, ktoré máš (kg x počet spolu)<input className="field mt-1.5" value={text} onChange={e => setPl(e.target.value)} /></label>{!plates.length && <p className="text-bad mt-1">Napíš ich napríklad takto: 20x4, 10x2</p>}<p className="text-mut text-[.92rem] mt-2">Natrvalo sa to dá uložiť k posilňovni v Profile.</p>
  </Sheet>
}
