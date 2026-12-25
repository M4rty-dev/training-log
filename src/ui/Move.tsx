import { Pause, Play } from 'lucide-react'
import { useEffect, useState, type ReactNode } from 'react'
import type { MuscleId } from '../data/muscles'

/** Zjednodušená schéma pohybu z boku alebo spredu. t = 0 je začiatok, t = 1 druhá krajná poloha. Uhly v stupňoch, 0 = doprava, 90 = hore. */
type P = [number, number]
interface Pose { hip: P; tor: number; hand?: P; arm?: P; elbow?: 1 | -1; foot?: P; leg?: P; knee?: 1 | -1; toe?: P; foot2?: P; cable?: P; load?: 'bar' | 'db' | 'hip' | 'back'; bg?: ReactNode }
interface Front { y: number; hand?: P; el?: P; arm?: P; load?: 'db'; bar?: number; cable?: boolean; sit?: boolean; lift?: number; hang?: boolean }
const T = 46, A = 25, L = 36, go = ([x, y]: P, a: number, l: number): P => [x + l * Math.cos(a * Math.PI / 180), y - l * Math.sin(a * Math.PI / 180)]
/** Kĺb medzi dvomi bodmi pri rovnako dlhých kostiach */
const mid = (a: P, b: P, l: number, s: number): P => { const dx = b[0] - a[0], dy = b[1] - a[1], d = Math.min(Math.hypot(dx, dy), 2 * l - .01) || 1, h = Math.sqrt(l * l - d * d / 4), k = Math.hypot(dx, dy) || 1; return [(a[0] + b[0]) / 2 + s * h * -dy / k, (a[1] + b[1]) / 2 + s * h * dx / k] }
const i = (a: number, b: number, t: number) => a + (b - a) * t, p = (a: P, b: P, t: number): P => [i(a[0], b[0], t), i(a[1], b[1], t)]
const S = { stroke: 'var(--s3)', strokeWidth: 5, strokeLinecap: 'round' as const, fill: 'none' }, D = (d: string) => <path d={d} {...S} />
const BENCH = D('M42 124H122M52 124V159M112 124V159'), INCL = D('M126 132H104L66 100M108 132V159'), SEAT = D('M66 126H104M85 126V159M66 126V70'), STACK = D('M184 159V-14H140'), STAND: Pick<Pose, 'hip' | 'tor' | 'foot'> = { hip: [100, 86], tor: 90, foot: [100, 157] }

const SIDE: Record<string, (t: number) => Pose> = {
  bench: t => ({ hip: [105, 113], tor: 180, hand: p([68, 98], [60, 64], t), elbow: 1, foot: [146, 157], knee: -1, load: 'bar', bg: BENCH }),
  dbbench: t => ({ hip: [105, 113], tor: 180, hand: p([66, 100], [60, 64], t), elbow: 1, foot: [146, 157], knee: -1, load: 'db', bg: BENCH }),
  incline: t => ({ hip: [116, 122], tor: 142, hand: p([90, 88], [84, 45], t), elbow: 1, foot: [152, 157], knee: -1, load: 'db', bg: INCL }),
  press: t => ({ hip: [86, 118], tor: 92, hand: p([100, 84], [132, 80], t), elbow: 1, foot: [122, 157], knee: -1, bg: SEAT }),
  ohp: t => ({ ...STAND, hand: p([110, 38], [102, -6], t), elbow: 1, load: 'bar' }),
  dbohp: t => ({ hip: [86, 118], tor: 90, hand: p([97, 66], [89, 24], t), elbow: 1, foot: [122, 157], knee: -1, load: 'db', bg: SEAT }),
  pushup: t => { const a = i(158, 174, t), f: P = [168, 152], hip = go(f, a, 2 * L); return { hip, tor: a, hand: [62, 157], elbow: 1, leg: [a - 180, a - 180], toe: [172, 158] } },
  dip: t => { const sh = p([98, 42], [108, 70], t), tor = i(90, 72, t); return { hip: go(sh, tor + 180, T), tor, hand: [102, 91], elbow: 1, leg: [i(-80, -70, t), -165], bg: D('M102 91H140M130 91V159') } },
  row: t => ({ hip: [74, 121], tor: i(84, 94, t), hand: p([124, 92], [90, 98], t), elbow: 1, foot: [136, 134], knee: -1, cable: [184, 96], bg: <>{D('M56 130H96M76 130V159M142 114V152')}{D('M184 159V60')}</> }),
  csrow: t => ({ hip: [78, 118], tor: 82, hand: p([128, 80], [94, 96], t), elbow: 1, foot: [112, 157], knee: -1, load: 'db', bg: D('M60 127H94M76 127V159M100 76V112M100 100H122V159') }),
  bentrow: t => ({ hip: [82, 92], tor: 28, hand: p([124, 119], [104, 88], t), elbow: 1, foot: [98, 157], knee: -1, load: 'bar' }),
  dbrow: t => ({ hip: [82, 92], tor: 22, hand: p([124, 122], [100, 92], t), elbow: 1, foot: [92, 157], knee: -1, load: 'db' }),
  straight: t => ({ ...STAND, hip: [92, 90], tor: 68, arm: [i(48, -72, t), i(42, -78, t)], cable: [168, -14], bg: STACK }),
  facepull: t => ({ ...STAND, hand: p([148, 34], [112, 28], t), elbow: -1, cable: [184, 22], bg: D('M184 159V0') }),
  curl: t => ({ ...STAND, arm: [i(-92, -86, t), i(-84, 58, t)], load: 'db' }),
  inclcurl: t => ({ hip: [112, 122], tor: 128, arm: [-90, i(-84, 62, t)], foot: [150, 157], knee: -1, load: 'db', bg: D('M124 132H100L70 88M106 132V159') }),
  preacher: t => ({ hip: [80, 118], tor: 80, arm: [-42, i(-36, 92, t)], foot: [116, 157], knee: -1, load: 'bar', bg: D('M62 127H96M78 127V159M96 90L122 114M112 106V159') }),
  pushdown: t => ({ ...STAND, tor: 84, arm: [i(-92, -98, t), i(38, -84, t)], cable: [140, -14], bg: STACK }),
  ohext: t => ({ ...STAND, hip: [96, 89], tor: 78, arm: [i(74, 66, t), i(196, 60, t)], cable: [18, 40], bg: D('M18 159V24') }),
  skull: t => ({ hip: [105, 113], tor: 180, arm: [96, i(92, 176, t)], foot: [146, 157], knee: -1, load: 'bar', bg: BENCH }),
  frontraise: t => ({ ...STAND, arm: [i(-86, 2, t), i(-84, 4, t)], load: 'db' }),
  squat: t => ({ hip: p([99, 87], [70, 128], t), tor: i(88, 56, t), foot: [100, 157], knee: -1, load: 'back' }),
  goblet: t => { const hip = p([99, 87], [72, 128], t), tor = i(88, 66, t), sh = go(hip, tor, T); return { hip, tor, foot: [100, 157], knee: -1, hand: [sh[0] + 17, sh[1] + 10], elbow: 1, load: 'db' } },
  deadlift: t => ({ hip: p([76, 112], [100, 87], t), tor: i(38, 88, t), foot: [102, 157], knee: -1, hand: p([114, 134], [106, 91], t), elbow: 1, load: 'bar' }),
  rdl: t => ({ hip: p([100, 87], [78, 93], t), tor: i(88, 18, t), foot: [100, 157], knee: -1, hand: p([106, 91], [112, 126], t), elbow: 1, load: 'bar' }),
  lunge: t => ({ hip: p([98, 90], [98, 122], t), tor: 88, foot: [126, 157], foot2: p([80, 157], [56, 154], .7), knee: -1, arm: [-90, -88], load: 'db' }),
  bulgarian: t => ({ hip: p([98, 92], [92, 122], t), tor: 80, foot: [118, 157], foot2: [48, 126], knee: -1, arm: [-90, -88], load: 'db', bg: D('M24 134H60M32 134V159M54 134V159') }),
  legpress: t => { const f = p([108, 84], [92, 106], t); return { hip: [66, 134], tor: 140, foot: f, knee: 1, toe: [f[0] + 7, f[1] - 9], arm: [-60, -20], bg: <>{D('M84 144H60L22 112M66 144V159')}<path d={`M${f[0] - 10} ${f[1] - 18}l26 20`} {...S} stroke="var(--mut)" /></> } },
  legext: t => ({ hip: [84, 116], tor: 98, leg: [0, i(-96, -4, t)], arm: [-95, -70], load: undefined, bg: D('M62 126H112M84 126V159M62 126V72') }),
  legcurl: t => ({ hip: [84, 116], tor: 98, leg: [0, i(-4, -104, t)], arm: [-95, -70], bg: D('M62 126H112M84 126V159M62 126V72') }),
  lyingcurl: t => ({ hip: [106, 112], tor: 180, leg: [0, i(0, 112, t)], arm: [-112, -100], bg: D('M44 122H138M56 122V159M126 122V159') }),
  thrust: t => { const a = i(-38, 2, t), sh: P = [52, 112]; return { hip: go(sh, a, T), tor: a + 180, foot: [138, 157], knee: -1, load: 'hip', bg: D('M22 122H58M30 122V159M52 122V159') } },
  bridge: t => { const a = i(4, 34, t), sh: P = [46, 147]; return { hip: go(sh, a, T), tor: a + 180, foot: [130, 157], knee: -1, arm: [-6, -4] } },
  calf: t => { const d = i(0, 12, t); return { hip: [100, 82 - d], tor: 90, foot: [100, 151 - d], toe: [113, 154], arm: [-90, -86], bg: D('M108 158H132') } },
  crunch: t => ({ hip: [84, 126], tor: i(80, 14, t), foot: [54, 156], knee: -1, arm: [i(20, -40, t), i(96, 30, t)], cable: [150, -14], bg: STACK }),
  legraise: t => ({ hip: [100, 82], tor: 90, hand: [100, -13], elbow: 1, leg: [i(-90, 6, t), i(-92, 2, t)], bg: D('M60 -14H140') }),
}
const FRONT: Record<string, (t: number) => Front> = {
  pulldown: t => ({ y: 118, hand: p([46, 24], [34, 72], t), sit: true, bar: -1, cable: true }), pullup: t => ({ y: i(108, 74, t), hand: [40, -6], bar: -6, hang: true }),
  lateral: t => ({ y: 88, arm: [i(-82, -2, t), i(-78, 4, t)], load: 'db' }), fly: t => ({ y: 88, hand: p([64, 46], [6, 56], t), el: p([41, 51], [27, 64], t) }), rearfly: t => ({ y: 88, hand: p([6, 54], [64, 46], t), el: p([25, 60], [41, 50], t) }), shrug: t => ({ y: 88, arm: [-84, -90], load: 'db', lift: i(0, 9, t) }),
}
const OF: Record<string, string> = {
  bench: 'bench-press close-grip-bench decline-press', dbbench: 'flat-db-press', incline: 'incline-db-press incline-bb-press smith-incline-press', press: 'machine-chest-press incline-machine-press', ohp: 'ohp push-press', dbohp: 'seated-db-press arnold-press machine-shoulder-press', pushup: 'push-up', dip: 'dip', row: 'seated-cable-row', csrow: 'chest-supported-row chest-supported-db-row', bentrow: 'bb-row pendlay-row t-bar-row', dbrow: 'db-row', straight: 'straight-arm-pulldown', facepull: 'face-pull', curl: 'db-curl hammer-curl ez-curl cable-curl rope-hammer-curl reverse-curl', inclcurl: 'incline-db-curl', preacher: 'preacher-curl', pushdown: 'triceps-pushdown', ohext: 'overhead-cable-ext', skull: 'skullcrusher', frontraise: 'front-raise plate-front-raise', squat: 'back-squat', goblet: 'goblet-squat', deadlift: 'deadlift', rdl: 'rdl', lunge: 'lunge', bulgarian: 'bulgarian-split-squat', legpress: 'leg-press', legext: 'leg-extension', legcurl: 'seated-leg-curl', lyingcurl: 'lying-leg-curl', thrust: 'hip-thrust', bridge: 'glute-bridge', calf: 'standing-calf-raise', crunch: 'cable-crunch', legraise: 'hanging-leg-raise',
  pulldown: 'lat-pulldown neutral-pulldown', pullup: 'pull-up chin-up', lateral: 'db-lateral-raise cable-lateral-raise machine-lateral-raise', fly: 'cable-fly pec-deck', rearfly: 'reverse-pec-deck cable-rear-fly', shrug: 'shrug bb-shrug',
}
const MOVE = new Map(Object.entries(OF).flatMap(([k, v]) => v.split(' ').map(e => [e, k] as const)))
export const hasMove = (id: string) => MOVE.has(id)
const HOT: Partial<Record<MuscleId, 'tor' | 'ua' | 'fa' | 'th' | 'sh'>> = { cu: 'tor', ch: 'tor', la: 'tor', mb: 'tor', tm: 'tor', tu: 'tor', lb: 'tor', ab: 'tor', df: 'ua', ds: 'ua', dr: 'ua', bi: 'ua', br: 'ua', tr: 'ua', fo: 'fa', qu: 'th', ha: 'th', gl: 'th', ca: 'sh' }
const Bone = ({ a, b, on, w = 10, far }: { a: P; b: P; on?: boolean; w?: number; far?: boolean }) => <line x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} stroke={on ? 'var(--data)' : far ? 'var(--fig2)' : 'var(--fig)'} strokeWidth={w} strokeLinecap="round" />
const Load = ({ at, k }: { at: P; k: Pose['load'] }) => k === 'db' ? <g transform={`translate(${at[0]} ${at[1]})`}><circle r="8.5" fill="var(--gold)" /><circle r="2.5" fill="var(--s1)" /></g> : k ? <g transform={`translate(${at[0]} ${at[1]})`}><circle r="19" fill="none" stroke="var(--crossfit)" strokeWidth="7" opacity=".92" /><circle r="4" fill="var(--ink)" /></g> : null

const Side = ({ f, hot }: { f: Pose; hot?: string }) => {
  const sh = go(f.hip, f.tor, T), head = go(f.hip, f.tor, T + 17), el = f.arm ? go(sh, f.arm[0], A) : f.hand ? mid(sh, f.hand, A, f.elbow ?? 1) : null, ha = f.arm ? go(el!, f.arm[1], A) : f.hand, kn = f.leg ? go(f.hip, f.leg[0], L) : mid(f.hip, f.foot!, L, f.knee ?? -1), an = f.leg ? go(kn, f.leg[1], L) : f.foot!, toe = f.toe ?? (f.leg ? go(an, f.leg[1] + 90, 11) : [an[0] + 12, an[1] + 1] as P), k2 = f.foot2 && mid(f.hip, f.foot2, L, -1)
  return <>{f.bg}{f.cable && ha && <line x1={f.cable[0]} y1={f.cable[1]} x2={ha[0]} y2={ha[1]} stroke="var(--mut)" strokeWidth="1.6" />}{k2 && <><Bone a={f.hip} b={k2} far /><Bone a={k2} b={f.foot2!} far w={9} /></>}{f.load === 'back' && <Load at={[sh[0] - 5, sh[1] - 3]} k="back" />}
    <Bone a={f.hip} b={kn} on={hot === 'th'} w={12} /><Bone a={kn} b={an} on={hot === 'sh'} /><Bone a={an} b={toe} w={7} /><Bone a={f.hip} b={sh} on={hot === 'tor'} w={15} /><circle cx={head[0]} cy={head[1]} r="10" fill="var(--fig)" />{f.load === 'hip' && <Load at={[f.hip[0], f.hip[1] - 11]} k="hip" />}
    {f.load !== 'back' && f.load !== 'hip' && ha && <Load at={ha} k={f.load} />}{el && ha && <><Bone a={sh} b={el} on={hot === 'ua'} w={9} /><Bone a={el} b={ha} on={hot === 'fa'} w={8} /></>}</>
}
const Facing = ({ f, hot }: { f: Front; hot?: string }) => {
  const y = f.y, up = f.lift ?? 0, S1: P = [100 + 17, y - T + 2 - up], m = (q: P): P => [200 - q[0], q[1]], el = f.arm ? go(S1, f.arm[0], A) : f.el ? [100 + f.el[0], f.el[1]] as P : mid(S1, [100 + f.hand![0], f.hand![1]], A, 1), ha: P = f.arm ? go(el, f.arm[1], A) : [100 + f.hand![0], f.hand![1]], hip: P = [108, y], kn: P = f.sit ? [122, y + 8] : f.hang ? [110, y + 30] : [111, y + 34], an: P = f.sit ? [122, 156] : f.hang ? [108, y + 52] : [113, 156]
  return <>{f.sit && D(`M76 ${y + 10}H124M100 ${y + 10}V159`)}{f.bar !== undefined && !f.sit && D(`M44 ${f.bar}H156`)}{f.cable && <><line x1="100" y1="-18" x2="100" y2={ha[1] - 4} stroke="var(--mut)" strokeWidth="1.6" />{D(`M${200 - ha[0] - 8} ${ha[1] - 3}H${ha[0] + 8}`)}</>}
    {[(q: P) => q, m].map((g, k) => <g key={k}><Bone a={g(hip)} b={g(kn)} on={hot === 'th'} w={11} /><Bone a={g(kn)} b={g(an)} />{f.load && <Load at={g(ha)} k="db" />}</g>)}<path d={`M${100 - 17} ${S1[1]}H117L109 ${y}H91z`} fill={hot === 'tor' ? 'var(--data)' : 'var(--fig)'} stroke={hot === 'tor' ? 'var(--data)' : 'var(--fig)'} strokeWidth="9" strokeLinejoin="round" /><circle cx="100" cy={y - T - 18} r="10.5" fill="var(--fig)" />{[(q: P) => q, m].map((g, k) => <g key={k}><Bone a={g(S1)} b={g(el)} on={hot === 'ua'} w={9} /><Bone a={g(el)} b={g(ha)} on={hot === 'fa'} w={8} /></g>)}</>
}
const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches
/** at pevne nastaví polohu (kontrolný hárok), inak sa schéma hýbe a ťuknutím sa zastaví. */
export const Move = ({ id, name, muscle, at }: { id: string; name: string; muscle?: MuscleId; at?: number }) => {
  const [run, setRun] = useState(() => at === undefined && !still()), [t, setT] = useState(at ?? 0), k = MOVE.get(id)
  useEffect(() => { if (!run) return; let r = 0, t0 = 0; const f = (n: number) => { t0 ||= n; const c = ((n - t0) / 3400) % 1, u = c < .4 ? c / .4 : c < .5 ? 1 : c < .9 ? 1 - (c - .5) / .4 : 0; setT((1 - Math.cos(Math.PI * u)) / 2); r = requestAnimationFrame(f) }; r = requestAnimationFrame(f); return () => cancelAnimationFrame(r) }, [run])
  if (!k) return null; const hot = muscle && HOT[muscle]
  return <button className="mv" aria-label={`${name}: schéma pohybu, ${run ? 'zastaviť' : 'spustiť'}`} onClick={() => { if (!run && still()) setT(t < .5 ? 1 : 0); else setRun(!run) }}><svg viewBox="0 -26 200 192" aria-hidden><path d="M8 162H192" stroke="var(--s3)" strokeWidth="2" />{SIDE[k] ? <Side f={SIDE[k](t)} hot={hot} /> : <Facing f={FRONT[k](t)} hot={hot} />}</svg><span className="mvb">{run ? <Pause size={15} fill="currentColor" /> : <Play size={15} fill="currentColor" />}</span></button>
}
export const MOVES = Object.entries(OF).map(([k, v]) => [k, v.split(' ')[0]] as const)
