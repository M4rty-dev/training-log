import { ArrowRight, FlaskConical, MessageCircleQuestion, Trophy } from 'lucide-react'
import { useMemo, useState } from 'react'
import { points } from '../logic/analysis'
import { addDays, dur, isoDay, relDay, weekStart } from '../logic/dates'
import { kg, num, plural } from '../logic/format'
import { inWeek, onDay, records, seconds, totals } from '../logic/summary'
import { Donut, Heat, Spark, Stack, Versus } from '../ui/Chart'
import { go, useExercises, useHistory, type Full } from '../ui/hooks'
import { Chips, Delta, Empty, Lead, Metrics, Page, Row, Sec, Seg, Skel } from '../ui/kit'
import { Badge, SPORT, kindOf, sportColor, type Kind } from '../ui/sport'
import { SessionRow } from './Home'
import { MuscleTab } from './Muscles'

type Tab = 'prehlad' | 'sila' | 'svaly' | 'historia'
const KINDS = Object.keys(SPORT) as Kind[], byKind = (a: Full[]) => KINDS.map(k => ({ k, name: SPORT[k], c: sportColor(k), v: a.filter(f => kindOf(f.session) === k).reduce((x, f) => x + seconds(f), 0) })).filter(x => x.v > 0).sort((p, q) => q.v - p.v)
export const Stats = ({ tab }: { tab: string }) => {
  const hist = useHistory(), t = ((tab === 'cviky' ? 'sila' : ['sila', 'svaly', 'historia'].includes(tab) ? tab : 'prehlad')) as Tab; if (!hist) return <Skel />
  return <Page title="Štatistiky"><Seg label="Časť" value={t} onChange={v => { location.replace('#/statistiky/' + v) }} items={[['prehlad', 'Prehľad'], ['sila', 'Sila'], ['svaly', 'Svaly'], ['historia', 'História']]} /><div className="h-6" />
    {t === 'svaly' ? <MuscleTab /> : hist.length === 0 ? <><Empty action={<button className="btn btn-p w-full" onClick={() => go('trening')}>Vybrať tréning</button>}>Tu budú tvoje tréningy a výkony. Začni prvým.</Empty>{t === 'prehlad' && <Links hist={hist} />}</> : t === 'prehlad' ? <Overview hist={hist} /> : t === 'sila' ? <Strength hist={hist} /> : <History hist={hist} />}</Page>
}

type M = 'time' | 'count' | 'sets' | 'volume'
const Overview = ({ hist }: { hist: Full[] }) => {
  const { get } = useExercises(), [m, setM] = useState<M>('time'), now = new Date(), f = (v: number) => m === 'time' ? dur(v) : m === 'volume' ? kg(v) : num(v, 0)
  const [cur, prev] = useMemo(() => { const run = (y: number, mo: number, last: number) => { let s = 0; return Array.from({ length: last }, (_, i) => { const a = onDay(hist, new Date(y, mo, i + 1)), t = totals(a, get); s += m === 'time' ? t.seconds : m === 'count' ? t.count : m === 'sets' ? t.sets : t.volume; return s }) }, d = new Date(); return [run(d.getFullYear(), d.getMonth(), d.getDate()), run(d.getFullYear(), d.getMonth() - 1, new Date(d.getFullYear(), d.getMonth(), 0).getDate())] }, [hist, get, m]), same = prev[Math.min(prev.length, now.getDate()) - 1] ?? 0, d = cur.at(-1)! - same, split = byKind(hist.filter(x => +now - Date.parse(x.session.started_at) < 30 * 864e5)), MO = (k: number) => new Date(now.getFullYear(), now.getMonth() + k, 1).toLocaleDateString('sk-SK', { month: 'long' })
  return <><Chips label="Čo porovnať" value={m} onChange={setM} items={[['time', 'Čas'], ['count', 'Tréningy'], ['sets', 'Série'], ['volume', 'Objem']]} />
    <div className="mt-6 mb-2"><span className="big block hero">{f(cur.at(-1)!)}</span><p className="text-mut mt-2">tento mesiac{prev.at(-1)! > 0 && <>, <Delta v={d} text={f(Math.abs(d))} /> oproti rovnakému dňu v minulom</>}</p></div>
    <Versus now={cur} prev={prev} fmt={f} label={[MO(0), MO(-1)]} />
    <Sec title="Za 30 dní" more={() => go('obdobia')} moreText="Porovnať obdobia">{split.length ? <Donut data={split} fmt={v => num(v / 3600, 1) + ' h'} unit="spolu" /> : <p className="text-mut">Za 30 dní nie je zapísaný žiadny tréning.</p>}</Sec>
    <Sec title="Pravidelnosť" more={() => go('kalendar')} moreText="Kalendár"><Heat hist={hist} /></Sec><Links hist={hist} /></>
}
const Links = ({ hist }: { hist: Full[] }) => { const n = (k: Kind) => { const a = hist.filter(f => kindOf(f.session) === k); return a.length ? `${plural(a.length, 'tréning', 'tréningy', 'tréningov')}, ${relDay(a[0].session.started_at)}` : 'zatiaľ nič' }; return <><Sec title="Podľa športu"><div className="group">{([['crossfit', 'crossfit'], ['stairs', 'schody'], ['fire', 'hasici'], ['swim', 'plavanie']] as const).map(([k, p]) => <Row key={k} lead={<Badge sport={k} size={36} />} title={SPORT[k]} sub={n(k)} onClick={() => go(p)} />)}</div></Sec>
  <Sec title="Rozbor"><div className="group"><Row lead={<Lead><MessageCircleQuestion size={23} /></Lead>} title="Hybrid Coach" sub="Odpovede z tvojich záznamov" onClick={() => go('coach')} /><Row lead={<Lead><FlaskConical size={23} /></Lead>} title="Training Lab" sub="Vyskúšaj dva prístupy a porovnaj ich" onClick={() => go('lab')} /></div></Sec></> }

/** Vývoj každého cviku. Zmena je najlepšia séria za posledné 4 týždne proti štyrom predtým. */
const Strength = ({ hist }: { hist: Full[] }) => {
  const { get } = useExercises(), [sort, setSort] = useState<'last' | 'up'>('last'), rows = useMemo(() => { const now = Date.now(), W4 = 28 * 864e5; return [...new Set(hist.flatMap(f => f.items.map(i => i.we.exercise_id)))].map(id => { const p = points(id, hist, get), best = (a: number, b: number) => Math.max(0, ...p.filter(x => { const t = now - Date.parse(x.at); return t >= a && t < b }).map(x => x.index)), a = best(W4, 2 * W4), b = best(0, W4); return { id, p, pct: a && b ? (b / a - 1) * 100 : null } }).filter(x => x.p.length) }, [hist, get]), best = useMemo(() => records(hist, get), [hist, get]), recs = best.filter(r => Date.now() - Date.parse(r.at) < 30 * 864e5).length, list = sort === 'last' ? [...rows].sort((a, b) => b.p.at(-1)!.at.localeCompare(a.p.at(-1)!.at)) : [...rows].filter(x => x.pct !== null).sort((a, b) => b.pct! - a.pct!), up = rows.filter(x => (x.pct ?? 0) > 1).length, now = new Date()
  const weeks = Array.from({ length: 10 }, (_, i) => addDays(weekStart(now), -7 * (9 - i))).map((from, i) => ({ from, i, v: totals(inWeek(hist, from), get).volume }))
  if (!rows.length) return <Empty action={<button className="btn btn-p w-full" onClick={() => go('trening')}>Vybrať tréning</button>}>Po prvom posilňovaní tu uvidíš vývoj každého cviku.</Empty>
  return <><Metrics items={[[recs, 'rekordov za 30 dní'], rows.some(x => x.pct !== null) && [`${up}/${rows.filter(x => x.pct !== null).length}`, 'cvikov ide hore']]} />
    <Sec title="Objem po týždňoch"><Stack fmt={kg} data={weeks.map(({ from, i, v }) => ({ label: i === 9 ? 'tento týždeň' : i === 8 ? 'minulý týždeň' : `týždeň od ${from.getDate()}. ${from.getMonth() + 1}.`, short: `${from.getDate()}. ${from.getMonth() + 1}.`, segs: v ? [{ name: 'Posilňovanie', c: 'var(--strength)', v }] : [] }))} /></Sec>
    {best.length > 0 && <Sec title="Posledné rekordy"><div className="hs">{best.slice(0, 8).map((r, k) => <button key={k} className="text-left rounded-[22px] bg-s1 p-4" style={{ width: 164 }} onClick={() => go('cvik/' + r.exercise_id)}><span className="flex items-center justify-between"><span className="big" style={{ fontSize: 28 }}>{r.set.weight_kg ? <>{num(r.set.weight_kg)}<small>× {num(r.set.reps)}</small></> : <>{num(r.set.reps)}<small>×</small></>}</span><Trophy size={18} className="text-gold" /></span><span className="block font-semibold leading-tight mt-3 truncate">{get(r.exercise_id).name}</span><span className="text-mut text-[.86rem]">{relDay(r.at)}</span></button>)}</div></Sec>}
    <Sec title="Cviky"><Seg label="Zoradiť" value={sort} onChange={setSort} items={[['last', 'Posledné'], ['up', 'Najväčšie zlepšenie']]} /><div className="list mt-2">{list.map(x => { const l = x.p.at(-1)!; return <button key={x.id} className="li" onClick={() => go('cvik/' + x.id)}><span className="flex-1 min-w-0"><span className="block font-semibold leading-snug">{get(x.id).name}</span><span className="block text-mut text-[.9rem] mt-0.5">{l.weight ? `${num(l.weight)} kg × ${num(l.reps)}` : `${num(l.reps)} opak.`}, {relDay(l.at)}</span></span><Spark data={x.p.slice(-12).map(q => q.index)} color="var(--strength)" /><span className="text-right" style={{ minWidth: 58 }}>{x.pct === null ? <span className="text-mut text-[.86rem]">nové</span> : <Delta v={Math.abs(x.pct) < .05 ? 0 : x.pct} text={`${num(Math.abs(x.pct), 1)} %`} />}</span></button> })}</div><p className="text-mut text-[.9rem] mt-4">Percentá porovnávajú najlepšiu sériu za posledné 4 týždne so štyrmi predtým, spolu váhu aj opakovania.</p></Sec></>
}

const History = ({ hist }: { hist: Full[] }) => {
  const { get } = useExercises(), [k, setK] = useState<Kind | 'all'>('all'), [n, setN] = useState(8), now = new Date(), list = k === 'all' ? hist : hist.filter(f => kindOf(f.session) === k), used = KINDS.filter(x => hist.some(f => kindOf(f.session) === x)), w = Array.from({ length: 10 }, (_, i) => { const from = addDays(weekStart(now), -7 * (9 - i)); return { from, a: inWeek(list, from) } })
  const weeks = new Map<string, Full[]>(); for (const f of list) { const d = isoDay(weekStart(new Date(f.session.started_at))); weeks.set(d, [...(weeks.get(d) ?? []), f]) }
  return <>{used.length > 1 && <div className="mb-6"><Chips label="Šport" value={k} onChange={setK} items={[['all', 'Všetko'] as const, ...used.map(x => [x, SPORT[x]] as const)]} /></div>}
    <Stack fmt={dur} data={w.map(({ from, a }, i) => ({ label: i === 9 ? 'tento týždeň' : i === 8 ? 'minulý týždeň' : `týždeň od ${from.getDate()}. ${from.getMonth() + 1}.`, short: `${from.getDate()}. ${from.getMonth() + 1}.`, segs: byKind(a) }))} />
    {[...weeks].slice(0, n).map(([d, a]) => { const s = totals(a, get), from = new Date(d + 'T12:00'), to = addDays(from, 6); return <Sec key={d} title={`${from.getDate()}. ${from.getMonth() + 1}. až ${to.getDate()}. ${to.getMonth() + 1}.${to.getFullYear() === now.getFullYear() || from.getFullYear() === now.getFullYear() ? '' : ` ${to.getFullYear()}`}`} right={<span className="text-mut text-[.93rem] num font-normal">{[s.seconds ? dur(s.seconds) : '', s.volume ? kg(s.volume) : ''].filter(Boolean).join(', ')}</span>}><div className="list">{a.map(f => <SessionRow key={f.session.id} f={f} date />)}</div></Sec> })}
    {weeks.size > n && <button className="btn w-full mt-7" onClick={() => setN(n + 12)}>Staršie týždne<ArrowRight size={18} /></button>}</>
}
