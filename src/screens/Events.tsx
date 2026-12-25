import { Plus } from 'lucide-react'
import { useState } from 'react'
import { FIRE_2026 } from '../data/plan'
import { patch } from '../db/db'
import type { Event } from '../db/types'
import { clock, fmtDate, isoDay } from '../logic/dates'
import { num, plural } from '../logic/format'
import { modeOf } from '../logic/modes'
import { go, useHistory, useSettings } from '../ui/hooks'
import { Empty, Meter, Metrics, Page, Row, Sec, Skel, toast } from '../ui/kit'
import { Badge, kindOf, type Kind } from '../ui/sport'
import { DISC, EventSheet, daysTo, inDays, useEvents } from './Goals'
import { Links } from './Sports'

const kind = (e: Event): Kind => ({ stairs: 'stairs', tfa: 'fire', crossfit: 'crossfit', swim: 'swim', run: 'run', aos: 'other', other: 'other' } as const)[e.discipline]
const blank = (f: Partial<Event>): Partial<Event> => ({ discipline: 'stairs', ...f })
/** Súťažný prehľad: čo je najbližšie, ako si na tom a čo príde potom. */
export const Events = () => {
  const ev = useEvents(), hist = useHistory(), s = useSettings(), [e, setE] = useState<Event | Partial<Event> | null>(null); if (!ev || !hist) return <Skel back />
  const today = isoDay(new Date()), up = ev.filter(x => x.held_on >= today), past = ev.filter(x => x.held_on < today).reverse(), n = up[0], rest = up.slice(1), fire = rest.filter(x => x.discipline === 'tfa'), other = rest.filter(x => x.discipline !== 'tfa'), d = n ? daysTo(n.held_on) : 0, taper = n && n.taper_days > 0 && d <= Math.max(14, n.taper_days) && modeOf(s) !== 'competition'
  const near = n ? hist.filter(f => kindOf(f.session) === kind(n) && f.session.data?.result_s && (!n.floors || f.session.data.floors === n.floors)) : [], best = near.length ? Math.min(...near.map(f => f.session.data.result_s!)) : null, from = n?.previous_s ?? null, now = best !== null && (from === null || best < from) ? best : from, pct = n?.goal_s && from && now !== null && from > n.goal_s ? Math.max(0, Math.min(1, (from - now) / (from - n.goal_s))) : null
  const prep = n ? hist.filter(f => kindOf(f.session) === kind(n) && Date.now() - Date.parse(f.session.started_at) < 42 * 864e5).length : 0
  const R = ({ x }: { x: Event }) => <Row lead={<span className="text-center flex-none" style={{ width: 46 }}><span className="big block" style={{ fontSize: 25 }}>{+x.held_on.slice(8)}</span><span className="text-mut text-[.78rem] font-semibold">{new Date(x.held_on + 'T12:00').toLocaleDateString('sk-SK', { month: 'short' }).replace('.', '')}</span></span>} title={x.title} sub={[x.place, x.floors ? `${x.floors} poschodí` : '', x.goal_s ? `cieľ ${clock(x.goal_s)}` : ''].filter(Boolean).join(', ') || DISC[x.discipline]} right={<span className="text-mut num">{x.held_on < today ? x.result_s ? <span className="text-ink text-[1.1rem]">{clock(x.result_s)}</span> : 'doplniť' : inDays(x.held_on)}</span>} onClick={() => setE(x)} />
  return <Page title="Súťaže" backTo="plany" tone={n ? `var(--${kind(n)})` : undefined} right={<button className="icb" aria-label="Pridať: Súťaže" onClick={() => setE(blank({}))}><Plus size={25} /></button>}>
    {!n ? <Empty action={<button className="btn btn-p w-full" onClick={() => setE(blank({}))}>Pridať súťaž</button>}>Pred tebou nie je žiadna súťaž.</Empty> : <section>
      <button className="w-full text-left" onClick={() => setE(n)}><span className="flex items-end gap-4"><span className="big" style={{ fontSize: 'clamp(6rem, 34vw, 9rem)', color: `var(--${kind(n)})` }}>{d}</span><span className="pb-2 text-[1.1rem] font-semibold">{plural(d, 'deň', 'dni', 'dní').replace(/^\S+ /, '')}<span className="block text-mut font-normal">{fmtDate(n.held_on + 'T12:00')}</span></span></span><h2 className="mt-2" style={{ fontSize: '2rem', lineHeight: 1.05 }}>{n.title}</h2><p className="text-mut mt-2">{[n.place, DISC[n.discipline], n.note].filter(Boolean).join(', ')}</p></button>
      <div className="mt-6"><Metrics items={[n.previous_s && [clock(n.previous_s), 'minule'], n.goal_s && [clock(n.goal_s), 'cieľ pod'], n.floors && [n.floors, 'poschodí'], !n.previous_s && !n.goal_s && [prep, 'tréningov za 6 týždňov']]} /></div>
      {n.goal_s && from ? <div className="mt-6"><Meter v={pct ?? 0} c={`var(--${kind(n)})`} /><p className="text-mut text-[.93rem] mt-2.5">{best !== null ? `Najrýchlejší zapísaný tréning ${clock(best)}. ` : 'Zatiaľ nemáš zapísaný porovnateľný výstup. '}{now !== null && now > n.goal_s ? `Do cieľa treba ubrať ${clock(now - n.goal_s)}${n.floors ? `, asi ${num((now - n.goal_s) / n.floors, 1)} s na poschodie` : ''}.` : 'Cieľový čas už v tréningu máš.'}</p></div> : !n.goal_s && <button className="btn w-full mt-6" onClick={() => setE(n)}>Doplniť cieľový čas</button>}
      {taper && <button className="btn btn-p w-full mt-5" onClick={async () => { await patch('user_settings', 'me', { mode: 'competition', mode_until: n.held_on }); toast('Do súťaže budú tréningy kratšie') }}>{d <= n.taper_days ? 'Teraz odľahčiť do súťaže' : 'Prepnúť na súťažný režim'}</button>}
      {['stairs', 'tfa'].includes(n.discipline) && <button className="btn w-full mt-2.5" onClick={() => go(n.discipline === 'tfa' ? 'hasici' : 'schody')}>Moje výstupy</button>}</section>}
    {other.length > 0 && <Sec title="Ďalej v sezóne"><div className="list">{other.map(x => <R key={x.id} x={x} />)}</div></Sec>}
    <Sec title="Hasičské súťaže" right={<button className="chip" onClick={() => setE(blank({ discipline: 'tfa' }))}><Plus size={17} />Pridať</button>}><p className="text-mut">TFA, TCC, FCC, SLŽH a Železný hasič, celé Slovensko.</p>{fire.length > 0 && <div className="list mb-6">{fire.map(x => <R key={x.id} x={x} />)}</div>}<Links /><h3 className="mt-7 mb-1">Kolá z roku 2026</h3><p className="text-mut text-[.92rem]">Termíny 2027 ešte zverejnené nie sú (stav 25. 12. 2026). Ťuknutím si kolo pridáš, keď budeš poznať dátum.</p><div className="list">{FIRE_2026.map(([t, day]) => <Row key={t} lead={<Badge sport="fire" off size={36} />} title={t} right={<span className="text-mut num">{day}</span>} onClick={() => setE(blank({ discipline: 'tfa', title: t, held_on: '' }))} />)}</div></Sec>
    {past.length > 0 && <Sec title="Odbehnuté"><div className="list">{past.map(x => <R key={x.id} x={x} />)}</div></Sec>}
    {e && <EventSheet e={'id' in e ? e as Event : null} init={e} onClose={() => setE(null)} />}</Page>
}
