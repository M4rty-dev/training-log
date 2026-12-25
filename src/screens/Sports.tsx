import { Camera, ExternalLink, ShieldAlert } from 'lucide-react'
import { useState } from 'react'
import { FIRE_LINKS } from '../data/plan'
import { clock, dur, fmtDate, relDay } from '../logic/dates'
import { num, plural } from '../logic/format'
import { seconds } from '../logic/summary'
import { pace100 } from '../logic/time'
import { Chart, Donut, Spark } from '../ui/Chart'
import { go, useHistory, type Full } from '../ui/hooks'
import { Chips, Empty, Metrics, Note, Page, Sec, Skel } from '../ui/kit'
import { ICON, SPORT, kindOf, type Kind } from '../ui/sport'
import { SportForm, WOD, score } from '../ui/SportForm'
import { inDays, useEvents } from './Goals'
import { SessionRow } from './Home'

const last = (a: Full[], d: number) => a.filter(f => Date.now() - Date.parse(f.session.started_at) < d * 864e5), mean = (a: number[]) => a.length ? a.reduce((x, y) => x + y, 0) / a.length : null
const Blank = ({ k, children, log }: { k: Kind; children: string; log: () => void }) => { const I = ICON[k]; return <Empty icon={<I size={34} />} action={<button className="btn btn-p w-full" onClick={log}>Zapísať prvý</button>}>{children}</Empty> }
const useLog = (k: Kind) => { const [on, set] = useState<false | 'form' | 'scan'>(false); return [set, on && <SportForm key="f" sport={k === 'fire' ? 'stairs' : k as 'swim'} title={k === 'fire' ? 'Hasičský tréning' : SPORT[k]} preset={k === 'fire' ? { suit: true } : undefined} scan={on === 'scan'} day={new Date()} onClose={() => set(false)} />] as const }
const Recent = ({ a }: { a: Full[] }) => { const [n, set] = useState(12); return <Sec title="Všetky záznamy"><div className="list">{a.slice(0, n).map(f => <SessionRow key={f.session.id} f={f} />)}</div>{a.length > n && <button className="btn w-full mt-5" onClick={() => set(n + 30)}>Zobraziť staršie</button>}</Sec> }

/** Porovnať sa dá iba rovnaký názov, typ výsledku a verzia. */
const wods = (all: Full[]) => { const by = new Map<string, Full[]>(); for (const f of all) if (score(f.session.data ?? {})) { const k = f.session.title.trim().toLowerCase(); by.set(k, [...(by.get(k) ?? []), f]) }
  return [...by.values()].filter(a => a.length > 1 && a[0].session.title.toLowerCase() !== 'crossfit').map(a => { const x = a.filter(f => f.session.data.rx !== false), y = x.length ? x : a, val = (f: Full) => f.session.data, mode = y.some(f => val(f).time_s) ? 'time' : y.some(f => val(f).rounds) ? 'rounds' : 'load', v = (f: Full) => mode === 'time' ? val(f).time_s : mode === 'rounds' ? val(f).rounds ? val(f).rounds! * 1000 + (val(f).reps ?? 0) : undefined : val(f).load_kg, z = y.filter(f => v(f)); return { a, z, best: z.reduce((p, q) => (mode === 'time' ? v(q)! < v(p)! : v(q)! > v(p)!) ? q : p), line: [...z].reverse().map(f => v(f)!), low: mode === 'time' } }) }
const TYPE_C = ['var(--crossfit)', 'var(--stairs)', 'var(--strength)', 'var(--swim)', 'var(--run)', 'var(--fire)', 'var(--bike)']
export const Crossfit = () => {
  const hist = useHistory(), [log, form] = useLog('crossfit'); if (!hist) return <Skel back />; const all = hist.filter(f => f.session.sport === 'crossfit'), m = last(all, 30), rep = wods(all), rpe = mean(m.map(f => f.session.data?.rpe).filter((x): x is number => !!x)), types = Object.entries(WOD).map(([k, n], i) => ({ name: n, c: TYPE_C[i], v: all.filter(f => f.session.data?.wod_type === k).length })).filter(x => x.v)
  return <Page title="CrossFit" backTo="statistiky" tone="var(--crossfit)">{!all.length ? <Blank k="crossfit" log={() => log('form')}>Zapíš prvý WOD. Keď dáš opakovanému WOD-u rovnaký názov, uvidíš tu zlepšenie.</Blank> : <><Metrics items={[[m.length, 'za 30 dní'], [dur(m.reduce((x, f) => x + seconds(f), 0)), 'čas za 30 dní'], rpe !== null && [num(rpe, 1), 'priemerné RPE']]} /><div className="flex gap-2.5 mt-7"><button className="btn btn-p flex-1" onClick={() => log('form')}>Zapísať WOD</button><button className="btn" onClick={() => log('scan')}><Camera size={20} />Z tabule</button></div>
    {rep.length > 0 && <Sec title="Opakované WOD-y"><div className="list">{rep.map(r => <button key={r.a[0].session.title} className="li" onClick={() => go('zaznam/' + r.best.session.id)}><span className="flex-1 min-w-0"><span className="block font-semibold">{r.a[0].session.title}</span><span className="block text-mut text-[.9rem]">{plural(r.a.length, 'pokus', 'pokusy', 'pokusov')}, najlepšie {relDay(r.best.session.started_at)}</span></span><Spark data={r.line} low={r.low} color="var(--crossfit)" /><span className="num text-[1.2rem] text-gold text-right" style={{ minWidth: 60 }}>{score(r.best.session.data).split(', ')[0]}</span></button>)}</div></Sec>}
    {types.length > 0 && <Sec title="Typy tréningov"><Donut data={types} fmt={v => num(v, 0)} unit="WOD-ov" /></Sec>}<Recent a={all} /></>}{form}</Page>
}

const gear = (f: Full) => { const x = f.session.data ?? {}; return x.adp ? 'odev a ADP' : x.suit ? 'odev' : x.gear_kg ? `${num(x.gear_kg)} kg` : 'bez výstroje' }
/** Výstupy sa porovnávajú iba pri rovnakom počte poschodí a rovnakej výstroji. */
const Climbs = ({ all, color }: { all: Full[]; color: string }) => {
  const key = (f: Full) => `${f.session.data?.floors}|${gear(f)}`, ok = all.filter(f => f.session.data?.floors && f.session.data?.result_s), keys = [...new Set(ok.map(key))].sort((a, b) => ok.filter(f => key(f) === b).length - ok.filter(f => key(f) === a).length), [k, setK] = useState(''), cur = keys.includes(k) ? k : keys[0]; if (!cur) return null
  const same = ok.filter(f => key(f) === cur).reverse(), best = Math.min(...same.map(f => f.session.data.result_s!)), fl = +cur.split('|')[0], name = (x: string) => `${x.split('|')[0]} poschodí, ${x.split('|')[1]}`
  return <Sec title="Najlepší výstup">{keys.length > 1 && <div className="mb-5"><Chips label="Porovnateľné podmienky" value={cur} onChange={setK} items={keys.map(x => [x, name(x)] as const)} /></div>}<div className="flex items-end gap-6 mb-5"><div><span className="big block" style={{ fontSize: 72 }}>{clock(best)}</span><span className="text-mut">{name(cur)}</span></div><div className="pb-0.5"><span className="big block" style={{ fontSize: 30 }}>{num(best / fl, 1)}<small>s</small></span><span className="text-mut text-[.88rem]">na poschodie</span></div></div>{same.length > 1 && <><Chart bare low pr color={color} fmt={clock} data={same.map(f => ({ at: f.session.started_at, label: fmtDate(f.session.started_at), v: f.session.data.result_s! }))} /><p className="text-mut text-[.9rem] mt-3">Nižšie je lepšie. Iný počet poschodí ani výstroj sa sem nemieša.</p></>}</Sec>
}
const Next = ({ d, color }: { d: string[]; color: string }) => { const e = useEvents()?.find(x => d.includes(x.discipline) && +new Date(x.held_on + 'T23:59') >= Date.now()); return e ? <button className="card w-full text-left flex items-center gap-4 mt-7" onClick={() => go('sutaze')}><span className="flex-1 min-w-0"><span className="block text-mut text-[.9rem]">Najbližšia súťaž</span><span className="block font-bold text-[1.15rem] leading-tight mt-0.5">{e.title}</span></span><span className="num text-[1.15rem]" style={{ color }}>{inDays(e.held_on)}</span></button> : null }
export const Stairs = () => {
  const hist = useHistory(), [log, form] = useLog('stairs'); if (!hist) return <Skel back />; const all = hist.filter(f => kindOf(f.session) === 'stairs'), m = last(all, 30)
  return <Page title="Schody" backTo="statistiky" tone="var(--stairs)" sub="Tower running bez výstroje">{!all.length ? <Blank k="stairs" log={() => log('form')}>Zapíš prvý výstup. Stačí počet poschodí a čas.</Blank> : <><Metrics items={[[m.length, 'za 30 dní'], [num(m.reduce((x, f) => x + (f.session.data?.floors ?? 0), 0)), 'poschodí za 30 dní'], [dur(m.reduce((x, f) => x + seconds(f), 0)), 'čas za 30 dní']]} /><button className="btn btn-p w-full mt-7" onClick={() => log('form')}>Zapísať výstup</button></>}<Next d={['stairs']} color="var(--stairs)" /><Climbs all={all} color="var(--stairs)" />{all.length > 0 && <Recent a={all} />}{form}</Page>
}
export const Fire = () => {
  const hist = useHistory(), [log, form] = useLog('fire'); if (!hist) return <Skel back />; const all = hist.filter(f => kindOf(f.session) === 'fire'), m = last(all, 30), adp = all.filter(f => f.session.data?.adp).length
  return <Page title="Hasiči" backTo="statistiky" tone="var(--fire)" sub="TFA, FCC, TCC, Železný hasič a tréning vo výstroji">{!all.length ? <Blank k="fire" log={() => log('form')}>Sem patrí všetko, čo zapíšeš so zásahovým odevom, ADP alebo záťažou.</Blank> : <><Metrics items={[[m.length, 'za 30 dní'], [dur(m.reduce((x, f) => x + seconds(f), 0)), 'čas za 30 dní'], [adp, 'celkovo s ADP']]} /><button className="btn btn-p w-full mt-7" onClick={() => log('form')}>Zapísať hasičský tréning</button></>}
    <Next d={['tfa']} color="var(--fire)" /><Climbs all={all} color="var(--fire)" />
    <div className="flex gap-3.5 items-start mt-8"><ShieldAlert size={26} className="flex-none text-gold" /><p className="mb-0">S nasadeným ADP nikdy netrénuj sám. Vždy s dohľadom niekoho, kto vie zasiahnuť.</p></div>
    {all.length > 0 && <Recent a={all} />}<Sec title="Kalendáre súťaží"><Links /></Sec>{form}</Page>
}
export const Links = () => <div className="list">{FIRE_LINKS.map(([t, s, u]) => <a key={u} className="li" href={u} target="_blank" rel="noreferrer"><span className="flex-1"><span className="block font-semibold">{t}</span><span className="block text-mut text-[.92rem]">{s}</span></span><ExternalLink size={18} className="text-mut" /></a>)}</div>

export const Swim = () => {
  const hist = useHistory(), [g, setG] = useState<'all' | 'easy' | 'hard'>('all'), [log, form] = useLog('swim'); if (!hist) return <Skel back />; const all = hist.filter(f => f.session.sport === 'swim'), a = all.filter(f => g === 'all' || f.session.data?.swim_goal === g), p = a.filter(f => f.session.data?.meters && seconds(f) > 0), v = (f: Full) => pace100(seconds(f), f.session.data.meters!)!, best = p.length ? Math.min(...p.map(v)) : 0
  return <Page title="Plávanie" backTo="statistiky" tone="var(--swim)">{!all.length ? <Blank k="swim" log={() => log('form')}>Zapíš prvé plávanie. Zo vzdialenosti a času sa vypočíta tempo.</Blank> : <><Chips label="Účel" value={g} onChange={setG} items={[['all', 'Všetko'], ['easy', 'Regeneračné'], ['hard', 'Výkonnostné']]} />
    {p.length > 0 ? <><div className="flex items-end gap-6 mt-7"><div><span className="big block" style={{ fontSize: 72 }}>{clock(best)}</span><span className="text-mut">najlepšie tempo na 100 m</span></div><div className="pb-0.5"><span className="big block" style={{ fontSize: 30 }}>{num(p.reduce((x, f) => x + f.session.data.meters!, 0) / 1000, 1)}<small>km</small></span><span className="text-mut text-[.88rem]">spolu</span></div></div>{p.length > 1 && <Sec title="Tempo"><Chart low pr color="var(--swim)" fmt={clock} data={[...p].reverse().map(f => ({ at: f.session.started_at, label: fmtDate(f.session.started_at), v: v(f), sub: f.session.data.meters + ' m' }))} /><p className="text-mut text-[.9rem] mt-3">Nižšie je rýchlejšie, ráta sa aj s prestávkami. Regeneračné plávanie má byť pomalé.</p></Sec>}</> : <Note>V tomto výbere chýba vzdialenosť, preto sa tempo nedá vypočítať.</Note>}<button className="btn btn-p w-full mt-8" onClick={() => log('form')}>Zapísať plávanie</button><Recent a={a} /></>}{form}</Page>
}
