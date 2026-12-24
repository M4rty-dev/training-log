import { useMemo, useState } from 'react'
import { MUSCLE_NAME, type MuscleId } from '../data/muscles'
import { patch, put } from '../db/db'
import { ALL, UPPER, balance, between, loads, weekly, type Load } from '../logic/analysis'
import { neglected } from '../logic/coach'
import { addDays, relDay, weekStart } from '../logic/dates'
import { num, plural } from '../logic/format'
import { BodyMap } from '../ui/BodyMap'
import { Chart } from '../ui/Chart'
import { go, useExercises, useHistory, useSettings } from '../ui/hooks'
import { Page, Row, Seg, Sheet, Stepper } from '../ui/kit'
import { useTargets } from '../ui/tips'

const SPAN = [['7', '7 dní'], ['w', 'Týždeň'], ['30', '30 dní']] as const, WHAT = [['weighted', 'Spolu'], ['direct', 'Priame'], ['indirect', 'Nepriame'], ['goal', 'Cieľ']] as const
type Span = (typeof SPAN)[number][0]; type What = (typeof WHAT)[number][0]
const sets = (v: number) => plural(v, 'séria', 'série', 'sérií')
/** Pás ukazuje cieľ, čiara skutočnosť */
const Bar = ({ v, r }: { v: number; r: [number, number] }) => { const max = Math.max(r[1] * 1.3, v, 1); return <span className="block relative h-2 rounded-full bg-s2 mt-1.5 overflow-hidden">{r[1] > 0 && <span className="absolute inset-y-0" style={{ left: `${r[0] / max * 100}%`, width: `${(r[1] - r[0]) / max * 100}%`, background: 'var(--okbg)' }} />}<span className="absolute inset-y-0 left-0 rounded-full" style={{ width: `${v / max * 100}%`, background: r[1] && v > r[1] ? 'var(--gold)' : r[1] && v >= r[0] ? 'var(--ok)' : 'var(--acc)' }} /></span> }

export const MuscleTab = () => {
  const hist = useHistory(), { get } = useExercises(), t = useTargets(), s = useSettings(), [span, setSpan] = useState<Span>('7'), [what, setWhat] = useState<What>('weighted'), [cfg, setCfg] = useState(false), f = s.indirect_pct / 100
  const l = useMemo(() => { if (!hist) return null; const now = new Date(); return loads(between(hist, span === 'w' ? weekStart(now) : addDays(now, -+span), addDays(now, 1)), get, f) }, [hist, get, span, f]), miss = useMemo(() => hist ? neglected(weekly(hist, get, new Date(), 4, f), t) : [], [hist, get, f, t]); if (!l || !hist) return null
  const weeks = span === '30' ? 30 / 7 : 1, goal = (m: MuscleId): [number, number] => [Math.round(t[m][0] * weeks), Math.round(t[m][1] * weeks)], val = (m: MuscleId) => what === 'goal' ? (goal(m)[0] ? l[m].weighted / goal(m)[0] : 0) : l[m][what], top = what === 'goal' ? 1 : Math.max(1, ...ALL.map(val)), old = hist.length > 0 && Date.parse(hist.at(-1)!.session.started_at) < Date.now() - 21 * 864e5
  const list = (a: MuscleId[]) => <div className="list mb-6">{[...a].sort((p, q) => l[q].weighted - l[p].weighted).map(m => <Row key={m} title={<span className="flex"><span className="flex-1">{MUSCLE_NAME[m]}</span><span className="num">{num(what === 'direct' ? l[m].direct : what === 'indirect' ? l[m].indirect : l[m].weighted, 1)}</span></span>} sub={<><Bar v={l[m].weighted} r={goal(m)} /><span className="block mt-1">{sub(l[m])}{t[m][1] ? `, cieľ ${goal(m).join('–')}` : ''}</span></>} onClick={() => go('sval/' + m)} />)}</div>
  return <><Seg label="Obdobie" value={span} onChange={setSpan} items={SPAN} /><div className="h-2" /><Seg label="Čo ukázať" value={what} onChange={setWhat} items={WHAT} /><div className="mt-5 mb-3"><BodyMap level={Object.fromEntries(ALL.map(m => [m, val(m) / top]))} on={m => go('sval/' + m)} /></div>
    <p className="text-mut text-center text-[.92rem] mb-5">{what === 'goal' ? 'Sýta farba znamená splnenú dolnú hranicu cieľa.' : 'Čím sýtejšia farba, tým viac zapísaných sérií.'} Mapa ukazuje záťaž, nie to, ako je sval zregenerovaný.</p>
    {old && miss.length > 0 && <div className="card mb-5"><h2 className="mb-1">Dlhodobo málo</h2><p className="text-mut">{miss.map(x => `${MUSCLE_NAME[x.m]} (${num(x.avg, 1)} týždenne, cieľ od ${t[x.m][0]})`).join(', ')}. Priemer za 4 týždne.</p></div>}
    <h2 className="mb-2">Horná časť tela</h2>{list(UPPER)}<h2 className="mb-1">Dolná časť tela</h2><p className="text-mut">Iba série z posilňovania. CrossFit a schody tu nie sú, lebo sa v sériách nemerajú.</p>{list(ALL.filter(m => !UPPER.includes(m)))}
    <div className="list"><Row title="Vyváženosť tréningu" sub="Prsia a chrbát, tlaky a príťahy" onClick={() => go('vyvazenost')} /><Row title="Ako sa rátajú nepriame série" sub={`Teraz ako ${s.indirect_pct} % priamej série`} onClick={() => setCfg(true)} /></div>
    {cfg && <Sheet title="Nepriame série" onClose={() => setCfg(false)}><p className="text-mut">Pri tlaku na prsia pracuje aj triceps, ale menej. Koľko sa mu z tej série pripočíta, je dohoda, nie meranie. Bežne sa používa polovica.</p><Stepper label="Podiel" value={s.indirect_pct} step={10} max={100} fmt={v => v + ' %'} set={v => patch('user_settings', 'me', { indirect_pct: v })} /></Sheet>}</>
}
const sub = (l: Load) => [l.direct ? `${l.direct} priamych` : '', l.indirect ? `${l.indirect} nepriamych` : '', l.last ? relDay(l.last) : 'nič zapísané'].filter(Boolean).join(', ')

export const MuscleDetail = ({ id }: { id: string }) => {
  const m = id as MuscleId, hist = useHistory(), { get } = useExercises(), all = useTargets(), s = useSettings(), f = s.indirect_pct / 100, w = useMemo(() => hist ? weekly(hist, get, new Date(), 12, f) : [], [hist, get, f]); if (!hist || !MUSCLE_NAME[m]) return null
  const t = all[m], now = w.at(-1)!.loads[m], m30 = loads(between(hist, addDays(new Date(), -30), addDays(new Date(), 1)), get, f)[m], ever = loads(hist, get, f)[m], set = (min: number, max: number) => put('muscle_targets', { id: m, min_sets: min, max_sets: Math.max(min, max) }), any = w.some(x => x.loads[m].weighted > 0)
  return <Page title={MUSCLE_NAME[m]} backTo="statistiky/svaly"><div className="list grid grid-cols-2 mb-6">{[[num(now.weighted, 1), `z cieľa ${t[1] ? t.join('–') : 'nie je'} tento týždeň`], [`${num(m30.sessions / (30 / 7), 1)}×`, 'týždenne za 30 dní'], [m30.rir === null ? '–' : num(m30.rir, 1), 'priemerné RIR za 30 dní'], [ever.last ? relDay(ever.last) : '–', 'naposledy']].map(([a, b], i) => <div key={b} className="px-4 py-3" style={{ borderTop: i > 1 ? '1px solid var(--s2)' : 0, borderLeft: i % 2 ? '1px solid var(--s2)' : 0 }}><span className="num block text-[1.3rem] leading-tight">{a}</span><span className="text-mut text-[.9rem]">{b}</span></div>)}</div>
    {any ? <><h2 className="mb-2">Posledných 12 týždňov</h2><div className="card mb-6"><Chart kind="bar" range={t[1] ? t : undefined} data={w.map(x => ({ label: `${x.from.getDate()}. ${x.from.getMonth() + 1}.`, v: x.loads[m].weighted, sub: `${x.loads[m].direct} priamych, ${x.loads[m].indirect} nepriamych` }))} />{t[1] > 0 && <p className="text-mut text-[.9rem] mt-2">Zelený pás je tvoj cieľ.</p>}</div></> : <p className="text-mut mb-6">Za posledných 12 týždňov tu nie je žiadna séria.</p>}
    <h2 className="mb-1">Týždenný cieľ</h2><div className="card mb-6"><Stepper label="Najmenej" value={t[0]} max={40} fmt={sets} set={v => set(v, t[1])} /><Stepper label="Najviac" value={t[1]} min={t[0]} max={60} fmt={sets} set={v => set(t[0], v)} /><p className="text-mut text-[.92rem] mt-2">Východiskový rozsah je orientačný a počíta s tým, že máš aj CrossFit. Presné optimum pre teba nepozná nikto, sleduj výkon a únavu.</p></div>
    {ever.exercises.length > 0 && <><h2 className="mb-2">Najčastejšie cviky</h2><div className="list">{ever.exercises.map(([e, n]) => <Row key={e} title={get(e).name} sub={sets(n)} onClick={() => go('cvik/' + e)} />)}</div></>}
  </Page>
}
export const Balance = () => {
  const hist = useHistory(), { get } = useExercises(), [d, setD] = useState<'28' | '84'>('28'); if (!hist) return null; const a = balance(between(hist, addDays(new Date(), -+d), addDays(new Date(), 1)), get)
  return <Page title="Vyváženosť" backTo="statistiky/svaly"><Seg label="Obdobie" value={d} onChange={setD} items={[['28', '4 týždne'], ['84', '12 týždňov']]} /><p className="text-mut mt-4">Koľko pracovných sérií ide na ktorú stranu. Je to pohľad na tréning, nie hodnotenie postavy.</p>{a.map(p => { const n = p.x + p.y, r = n ? p.x / n : .5, off = n >= 8 && (r > .68 || r < .32); return <div key={p.a} className="card mb-3"><div className="flex justify-between font-semibold"><span>{p.a}</span><span className="text-right">{p.b}</span></div>{n ? <><div className="flex gap-[3px] h-3 my-2"><span className="rounded-full bg-acc" style={{ width: `${r * 100}%` }} /><span className="rounded-full bg-s3 flex-1" /></div><div className="flex justify-between num text-mut"><span>{num(p.x, 1)}</span><span>{num(p.y, 1)}</span></div>{off && <p className="mt-2">Pomer je dosť jednostranný. {r > .5 ? p.b : p.a} má výrazne menej sérií.</p>}</> : <p className="text-mut mt-1">V tomto období nič.</p>}</div> })}<p className="text-mut text-[.92rem]">Predné a zadné ramená sa rátajú aj s nepriamymi sériami, ostatné iba s priamymi. Porovnanie pravej a ľavej strany appka zatiaľ nemá, série sa zapisujú pre obe strany spolu.</p></Page>
}
