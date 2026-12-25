import { useLiveQuery } from 'dexie-react-hooks'
import { useMemo, useState } from 'react'
import { alive, db } from '../db/db'
import type { Sport } from '../db/types'
import { addDays, clock, dur, isoDay } from '../logic/dates'
import { kg, num } from '../logic/format'
import { liftChange, report, type Report } from '../logic/periods'
import { Donut } from '../ui/Chart'
import { go, useExercises, useHistory } from '../ui/hooks'
import { Chips, Delta, Note, Page, Row, Sec, Skel } from '../ui/kit'
import { SPORT, sportColor } from '../ui/sport'
import { useBody } from './Body'
import { isDone, usePlan } from './Home'

type Pre = '7' | '30' | '90' | 'm' | 'own'
const L: [keyof Report, string, (v: number) => string][] = [['count', 'Tréningy', v => num(v, 0)], ['perWeek', 'Tréningov týždenne', v => num(v, 1)], ['seconds', 'Čas', v => dur(v)], ['plan', 'Splnený plán', v => Math.round(v * 100) + ' %'], ['sets', 'Pracovné série', v => num(v, 0)], ['reps', 'Opakovania', v => num(v, 0)], ['volume', 'Objem', kg], ['rir', 'Priemerné RIR', v => num(v, 1)], ['records', 'Osobné rekordy', v => num(v, 0)], ['weight', 'Hmotnosť', v => num(v, 1) + ' kg'], ['biceps', 'Biceps', v => num(v, 1) + ' cm'], ['waist', 'Pás', v => num(v, 1) + ' cm'], ['stairs', 'Schody, najlepšie na poschodie', v => num(v, 1) + ' s'], ['swim', 'Plávanie, najlepšie na 100 m', v => clock(v)], ['sleep', 'Spánok', v => num(v, 1) + ' h'], ['rhr', 'Pokojový tep', v => num(v, 0)], ['vo2', 'VO2max', v => num(v, 1)], ['steps', 'Kroky denne', v => Math.round(v).toLocaleString('sk-SK')]]
export const Periods = () => {
  const hist = useHistory(), { get } = useExercises(), plan = usePlan(), body = useBody(), days = useLiveQuery(async () => alive(await db.watch_days.toArray())), [p, setP] = useState<Pre>('7'), t0 = new Date(); t0.setHours(0, 0, 0, 0); const [own, setOwn] = useState(() => { const m = new Date(t0.getFullYear(), t0.getMonth(), 1), q = new Date(t0.getFullYear(), t0.getMonth() - 1, 1); return [isoDay(q), isoDay(addDays(m, -1)), isoDay(m), isoDay(t0)] })
  const r = useMemo(() => { if (!hist || !plan || !body || !days) return null; const d = (s: string, n = 0) => addDays(new Date(s + 'T00:00'), n), n = +p, now = new Date(isoDay(new Date()) + 'T00:00'), end = addDays(now, 1), pair = p === 'm' ? [{ from: new Date(now.getFullYear(), now.getMonth() - 1, 1), to: new Date(now.getFullYear(), now.getMonth(), 1) }, { from: new Date(now.getFullYear(), now.getMonth(), 1), to: end }] : p === 'own' ? [{ from: d(own[0]), to: d(own[1], 1) }, { from: d(own[2]), to: d(own[3], 1) }] : [{ from: addDays(end, -2 * n), to: addDays(end, -n) }, { from: addDays(end, -n), to: end }]; return { pair, r: pair.map(x => report(x, hist, get, body, days, plan, isDone)) } }, [hist, plan, body, days, get, p, own]); if (!r) return <Skel back />
  const [a, b] = r.r, ch = liftChange(a, b), f = (x: { from: Date; to: Date }) => `${x.from.getDate()}. ${x.from.getMonth() + 1}. až ${addDays(x.to, -1).getDate()}. ${addDays(x.to, -1).getMonth() + 1}.`, uneven = Math.abs(a.days - b.days) > 2, up = ch.filter(x => x.pct > 1).slice(0, 4), flat = ch.filter(x => x.pct < -3).slice(-3)
  const low = ['rhr', 'stairs', 'swim'], plain = ['rir', 'weight', 'biceps', 'waist']
  return <Page title="Obdobia" backTo="statistiky"><Chips label="Obdobie" value={p} onChange={setP} items={[['7', '7 dní'], ['30', '30 dní'], ['90', '90 dní'], ['m', 'Mesiac'], ['own', 'Vlastné']]} />
    {p === 'own' && <div className="grid grid-cols-2 gap-2.5 mt-5">{own.map((v, i) => <label key={i} className="text-[.92rem]">{['Prvé od', 'Prvé do', 'Druhé od', 'Druhé do'][i]}<input type="date" className="field mt-1.5" value={v} onChange={e => { if (e.target.value) setOwn(own.map((x, k) => k === i ? e.target.value : x)) }} /></label>)}</div>}
    <div className="mt-7"><span className="big block hero">{dur(b.seconds)}</span><p className="text-mut mt-2">{f(r.pair[1])}{a.seconds > 0 && <>, <Delta v={b.seconds - a.seconds} text={dur(Math.abs(b.seconds - a.seconds))} /> oproti {f(r.pair[0])}</>}</p></div>
    <div className="list mt-6">{L.filter(([k]) => k !== 'seconds' && (a[k] !== null || b[k] !== null)).map(([k, t, g]) => { const x = a[k] as number | null, y = b[k] as number | null, d = x !== null && y !== null ? y - x : null; return <div key={k} className="li"><span className="flex-1 min-w-0"><span className="block font-semibold leading-snug">{t}</span><span className="block text-mut text-[.9rem]">predtým {x === null ? 'nemerané' : g(x)}</span></span><span className="text-right"><span className="big block" style={{ fontSize: 27 }}>{y === null ? '–' : g(y)}</span>{d !== null && Math.abs(d) > 1e-6 && x !== null && x > 0 && <span className="text-[.88rem]">{plain.includes(k) ? <span className="num text-mut">{d > 0 ? '+' : '−'}{Math.abs(Math.round(d / x * 100))} %</span> : <Delta v={d} low={low.includes(k)} text={`${Math.abs(Math.round(d / x * 100))} %`} />}</span>}</span></div> })}</div>
    {uneven && <p className="text-mut mt-4">Obdobia nemajú rovnakú dĺžku ({a.days} a {b.days} dní), preto súčty neporovnávaj priamo. Týždenné priemery áno.</p>}
    {up.length > 0 && <Sec title="Najviac sa zlepšilo"><div className="list">{up.map(x => <Row key={x.id} title={get(x.id).name} right={<Delta v={x.pct} text={`${num(x.pct, 1)} %`} />} onClick={() => go('cvik/' + x.id)} />)}</div></Sec>}{flat.length > 0 && <Sec title="Slabšie než predtým"><div className="list">{flat.map(x => <Row key={x.id} title={get(x.id).name} right={<span className="num text-mut">−{num(Math.abs(x.pct), 1)} %</span>} onClick={() => go('cvik/' + x.id)} />)}</div></Sec>}
    {b.bySport.length > 0 && <Sec title="Čo si robil"><Donut unit="tréningov" fmt={v => num(v, 0)} data={b.bySport.map(([s, n]) => ({ name: SPORT[s as Sport], c: sportColor(s as Sport), v: n }))} /></Sec>}
    {ch.length > 0 && <Note>Percentá pri cvikoch porovnávajú najlepšiu sériu v oboch obdobiach, spolu váhu aj opakovania. Iba cviky, ktoré si robil v oboch.</Note>}</Page>
}
