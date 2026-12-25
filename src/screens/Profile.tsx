import { Building2, Camera, ChevronRight, Flag, GraduationCap, HeartPulse, Ruler, Settings as Cog, Target, TriangleAlert, Utensils, Watch } from 'lucide-react'
import { useLiveQuery } from 'dexie-react-hooks'
import { useMemo } from 'react'
import { alive, db, patch } from '../db/db'
import { useGarmin } from '../db/garmin'
import { isoDay } from '../logic/dates'
import { num, plural } from '../logic/format'
import { records, totals } from '../logic/summary'
import { go, useExercises, useHistory, useSettings, useSync } from '../ui/hooks'
import { Lead, Metrics, Page, Row, Sec, Skel } from '../ui/kit'
import { Logo } from '../ui/sport'
import { useBody } from './Body'
import { inDays, useEvents } from './Goals'
import { useGyms } from './Gyms'
import { usePhoto, usePhotos } from './Photos'

/** Rozcestník: všetko o tebe na jednom mieste, vpravo posledná hodnota. */
export const Profile = () => {
  const state = useSync(), conf = useLiveQuery(() => db.conflicts.count()) ?? 0, warn = conf ? ['Zmeny na dvoch zariadeniach', 'Pozri, ktorá verzia platí'] : state === 'error' ? ['Ukladanie na server zlyhalo', 'Dáta sú v telefóne, skúsi sa to znova'] : null
  const hist = useHistory(), { get } = useExercises(), body = useBody(), photos = usePhotos(), ev = useEvents(), s = useSettings(), g = useGarmin(), gyms = useGyms(), today = useLiveQuery(() => db.nutrition.get(isoDay(new Date()))), felt = useLiveQuery(() => db.checkins.get(isoDay(new Date()))), goals = useLiveQuery(async () => alive(await db.goals.toArray()).filter(x => !x.done_on).length), pic = usePhoto(photos?.find(p => p.pose === 'profile')?.id), recs = useMemo(() => hist ? records(hist, get).length : 0, [hist, get]); if (!hist || !body || !photos || !ev || !gyms) return <Skel />
  const t = totals(hist, get), w = body.filter(b => b.kind === 'weight').at(-1)?.value, next = ev.find(e => +new Date(e.held_on + 'T23:59') >= Date.now()), word = (s: string) => s.replace(/^\S+ /, ''), shots = photos.filter(p => p.pose !== 'profile').length
  const Go = ({ I, t, v, to }: { I: typeof Watch; t: string; v?: React.ReactNode; to: string }) => <Row lead={<Lead><I size={23} strokeWidth={1.9} /></Lead>} title={t} right={<span className="flex items-center gap-2 min-w-0 text-mut">{v && <span className="num truncate">{v}</span>}<ChevronRight size={19} className="flex-none" /></span>} onClick={() => go(to)} />
  return <Page title="Profil" right={<button className="icb" aria-label="Nastavenia" onClick={() => go('nastavenia')}><Cog size={23} /></button>}>
    <div className="flex items-center gap-4"><button className="flex-none overflow-hidden rounded-full bg-s1 grid place-items-center text-mut" style={{ width: 76, height: 76 }} aria-label="Profilová fotka" onClick={() => go('fotky')}>{pic ? <img src={pic} alt="" className="w-full h-full object-cover" /> : <Logo size={44} />}</button><label className="flex-1 min-w-0"><span className="text-mut text-[.88rem]">Zameranie</span><textarea key={s.focus} className="block w-full bg-transparent font-semibold resize-none leading-snug" rows={2} maxLength={120} defaultValue={s.focus} onBlur={e => { if (e.target.value !== s.focus) void patch('user_settings', 'me', { focus: e.target.value.replace(/\n/g, ' ') }) }} /></label></div>
    <div className="mt-6"><Metrics items={[[t.count, word(plural(t.count, 'tréning', 'tréningy', 'tréningov'))], [Math.round(t.seconds / 3600), 'spolu', 'h'], [recs, word(plural(recs, 'rekord', 'rekordy', 'rekordov'))]]} /></div>
    {warn && <div className="group mt-7"><Row lead={<Lead><TriangleAlert size={22} className="text-gold" /></Lead>} title={warn[0]} sub={warn[1]} onClick={() => go('nastavenia')} /></div>}
    <Sec title="Telo"><div className="group"><Go I={Ruler} t="Hmotnosť a miery" v={w && num(w) + ' kg'} to="telo" /><Go I={Camera} t="Progresové fotky" v={shots || undefined} to="fotky" /><Go I={Utensils} t="Strava" v={today?.protein_g ? `${num(today.protein_g)} z ${num(s.protein_g)} g` : undefined} to="strava" /><Go I={HeartPulse} t="Regenerácia" v={felt && !felt.deleted ? 'dnes zapísaná' : undefined} to="regeneracia" /></div></Sec>
    <Sec title="Ciele"><div className="group"><Go I={Flag} t="Súťaže" v={next && inDays(next.held_on)} to="sutaze" /><Go I={Target} t="Ciele a testy" v={goals || undefined} to="ciele" /></div></Sec>
    <Sec title="Viac"><div className="group"><Go I={Watch} t="Garmin" v={g.state?.connected ? 'prepojený' : undefined} to="garmin" /><Go I={Building2} t="Posilňovne" v={gyms.find(x => x.id === s.gym_id)?.name} to="posilnovne" /><Go I={GraduationCap} t="Ako to funguje" to="ucenie" /></div></Sec>
  </Page>
}
