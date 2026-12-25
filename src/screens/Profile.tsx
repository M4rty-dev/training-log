import { Building2, GraduationCap, HeartPulse, Ruler, Settings as Cog, TriangleAlert, Watch } from 'lucide-react'
import { useLiveQuery } from 'dexie-react-hooks'
import { useMemo } from 'react'
import { alive, db, patch } from '../db/db'
import { useGarmin } from '../db/garmin'
import { num, plural } from '../logic/format'
import { records, totals } from '../logic/summary'
import { go, useExercises, useHistory, useSettings, useSync } from '../ui/hooks'
import { Metrics, Page, Row, Sec, Skel } from '../ui/kit'
import { Logo } from '../ui/sport'
import { useBody } from './Body'
import { CAT, bestTest, inDays, showTest, useEvents, useTests } from './Goals'
import { usePhoto, usePhotos } from './Photos'

/** Športovec v číslach. Skóre schopností tu nie je, iba namerané výsledky. */
export const Profile = () => {
  const state = useSync(), conf = useLiveQuery(() => db.conflicts.count()) ?? 0, warn = conf ? ['Zmeny na dvoch zariadeniach', 'Pozri, ktorá verzia platí'] : state === 'error' ? ['Ukladanie na server zlyhalo', 'Dáta sú v telefóne, skúsi sa to znova'] : null
  const hist = useHistory(), { get } = useExercises(), body = useBody(), photos = usePhotos(), ev = useEvents(), tests = useTests(), s = useSettings(), g = useGarmin(), days = useLiveQuery(async () => alive(await db.watch_days.orderBy('id').toArray())), goals = useLiveQuery(async () => alive(await db.goals.toArray()).filter(x => !x.done_on)), pic = usePhoto(photos?.find(p => p.pose === 'profile')?.id), recs = useMemo(() => hist ? records(hist, get).length : 0, [hist, get]); if (!hist || !body || !ev || !tests || !days) return <Skel />
  const last = (k: string) => body.filter(b => b.kind === k).at(-1)?.value, vo = [...days].reverse().find(d => d.vo2max !== null)?.vo2max, t = totals(hist, get), next = ev.find(e => +new Date(e.held_on + 'T23:59') >= Date.now()), res = tests.map(x => ({ t: x.t, b: bestTest(x.t, x.r) })).filter(x => x.b), L: [string, string, string, typeof Watch][] = [['Garmin', g.state?.connected ? 'Prepojený' : 'Hodinky, spánok a import súborov', 'garmin', Watch], ['Regenerácia', 'Denný zápis a odporúčanie', 'regeneracia', HeartPulse], ['Telo a fotky', 'Hmotnosť, obvody, bielkoviny, progres', 'telo', Ruler], ['Posilňovne', 'Vybavenie a kotúče', 'posilnovne', Building2], ['Ako to funguje', 'Tréning vysvetlený so zdrojmi', 'ucenie', GraduationCap]]
  return <Page title="Profil" tone="var(--data)" right={<button className="icb" aria-label="Nastavenia" onClick={() => go('nastavenia')}><Cog size={23} /></button>}>
    <div className="flex items-center gap-5"><button className="flex-none overflow-hidden rounded-full bg-s1 grid place-items-center text-mut" style={{ width: 96, height: 96 }} aria-label="Profilová fotka" onClick={() => go('fotky')}>{pic ? <img src={pic} alt="" className="w-full h-full object-cover" /> : <Logo size={54} />}</button><label className="flex-1 min-w-0"><span className="text-mut text-[.88rem]">Zameranie</span><textarea key={s.focus} className="w-full bg-transparent font-bold text-[1.2rem] resize-none leading-snug" rows={2} maxLength={120} defaultValue={s.focus} onBlur={e => { if (e.target.value !== s.focus) void patch('user_settings', 'me', { focus: e.target.value.replace(/\n/g, ' ') }) }} /></label></div>
    {warn && <div className="group mt-6"><Row lead={<TriangleAlert size={22} className="flex-none text-gold" />} title={warn[0]} sub={warn[1]} onClick={() => go('nastavenia')} /></div>}
    <div className="mt-7"><Metrics items={[[t.count, plural(t.count, 'tréning', 'tréningy', 'tréningov').replace(/^\S+ /, '')], [Math.round(t.seconds / 3600), 'spolu', 'h'], [recs, plural(recs, 'rekord', 'rekordy', 'rekordov').replace(/^\S+ /, '')], !!last('weight') && [num(last('weight')), 'hmotnosť', 'kg'], !!last('height') && [num(last('height')), 'výška', 'cm'], !!vo && [num(vo), 'VO2max']]} /></div>
    <div className="sec list border-y border-line">{L.map(([a, b, p, I]) => <Row key={p} lead={<I size={24} strokeWidth={1.9} className="flex-none mx-1" />} title={a} sub={b} onClick={() => go(p)} />)}</div>
    {(next || (goals && goals.length > 0)) && <Sec title="Pred tebou" more={() => go('plany/ciele')} moreText="Ciele"><div className="list">{next && <Row title={next.title} sub="Súťaž" right={<span className="num">{inDays(next.held_on)}</span>} onClick={() => go('sutaze')} />}{goals?.slice(0, 3).map(x => <Row key={x.id} title={x.title} sub="Cieľ" onClick={() => go('plany/ciele')} />)}</div></Sec>}
    {res.length > 0 && <Sec title="Najlepšie výsledky testov"><div className="list">{res.slice(0, 8).map(x => <Row key={x.t.id} title={x.t.name} sub={CAT[x.t.category]} right={<span className="num text-[1.15rem]">{showTest(x.b!.value, x.t.unit)}</span>} onClick={() => go('test/' + x.t.id)} />)}</div></Sec>}
  </Page>
}
