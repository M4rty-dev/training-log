import { CalendarDays, ChartNoAxesColumn, Dumbbell, House, User } from 'lucide-react'
import { useEffect, useState } from 'react'
import { sb, sync } from './db/cloud'
import { autoGarmin } from './db/garmin'
import { syncPhotos } from './db/photos'
import { Active, MiniActive } from './screens/Active'
import { Body } from './screens/Body'
import { Diag } from './screens/Diag'
import { ActivityDetail, GarminPage } from './screens/Garmin'
import { TestPage } from './screens/Goals'
import { Gyms } from './screens/Gyms'
import { Home } from './screens/Home'
import { Login } from './screens/Login'
import { Calendar, Crossfit, Periods, Stairs, Swim } from './screens/More'
import { Balance, MuscleDetail } from './screens/Muscles'
import { Photos } from './screens/Photos'
import { Plans, TemplateEdit } from './screens/Plans'
import { Prep } from './screens/Prep'
import { Profile } from './screens/Profile'
import { Recovery } from './screens/Recovery'
import { Coach, Lab, LabDetail, Learn } from './screens/Smart'
import { ExerciseDetail, SessionDetail, Stats } from './screens/Stats'
import { Train } from './screens/Train'
import { ExerciseProvider, go, useRoute, useSettings } from './ui/hooks'
import { Toaster } from './ui/kit'

const TABS = [['', 'Domov', House], ['trening', 'Tréning', Dumbbell], ['plany', 'Plány', CalendarDays], ['statistiky', 'Štatistiky', ChartNoAxesColumn], ['profil', 'Profil', User]] as const
const PARENT: Record<string, string> = { sablona: 'plany', cvik: 'plany', test: 'plany', priprava: 'trening', regeneracia: '', zaznam: 'statistiky', sval: 'statistiky', vyvazenost: 'statistiky', kalendar: 'statistiky', obdobia: 'statistiky', schody: 'statistiky', plavanie: 'statistiky', crossfit: 'statistiky', coach: 'statistiky', lab: 'statistiky', garmin: 'profil', aktivita: 'profil', telo: 'profil', fotky: 'profil', ucenie: 'profil', posilnovne: 'profil', diagnostika: 'profil' }
const Screen = ({ r }: { r: string[] }) => { const [a, b = '', c = ''] = r; switch (a) { case 'trening': return <Train />; case 'plany': return <Plans tab={b} />; case 'sablona': return <TemplateEdit id={b} />; case 'cvik': return <ExerciseDetail id={b} />; case 'statistiky': return <Stats tab={b} />; case 'zaznam': return <SessionDetail id={b} fresh={c === 'hotovo'} />; case 'profil': return <Profile />; case 'aktivny': return <Active />; case 'priprava': return <Prep id={b} />; case 'sval': return <MuscleDetail id={b} />; case 'vyvazenost': return <Balance />; case 'regeneracia': return <Recovery />; case 'garmin': return <GarminPage />; case 'aktivita': return <ActivityDetail id={b} />; case 'test': return <TestPage id={b} />; case 'telo': return <Body />; case 'fotky': return <Photos />; case 'kalendar': return <Calendar />; case 'obdobia': return <Periods />; case 'schody': return <Stairs />; case 'plavanie': return <Swim />; case 'crossfit': return <Crossfit />; case 'coach': return <Coach />; case 'lab': return b ? <LabDetail id={b} /> : <Lab />; case 'ucenie': return <Learn id={b} />; case 'posilnovne': return <Gyms />; case 'diagnostika': return <Diag />; default: return <Home /> } }

/** Po otvorení: odoslať a stiahnuť zmeny, potom fotky, potom Garmin. */
const open = async () => { await sync(); await syncPhotos(); await autoGarmin() }
export const App = () => {
  const r = useRoute(), { theme } = useSettings(), [user, setUser] = useState<boolean | null>(sb ? null : true), path = r.join('/')
  useEffect(() => { document.documentElement.dataset.theme = theme; document.querySelector('meta[name=theme-color]')?.setAttribute('content', theme === 'dark' ? '#000000' : '#eceef2') }, [theme])
  useEffect(() => { if (!sb) return; void sb.auth.getSession().then(({ data }) => { setUser(!!data.session); if (data.session) void open() }); const { data } = sb.auth.onAuthStateChange((e, s) => { setUser(!!s); if (e === 'SIGNED_IN' && s) setTimeout(open, 0) }); return () => data.subscription.unsubscribe() }, [])
  useEffect(() => { scrollTo(0, 0) }, [path])
  if (user === null) return null; if (!user) return <Login />
  const cur = PARENT[r[0]] ?? r[0], full = r[0] === 'aktivny'
  return <ExerciseProvider><Screen key={r.slice(0, 2).join('/')} r={r} />{!full && <div className="fixed inset-x-0 bottom-0 z-20"><MiniActive /><nav className="nav grid grid-cols-5" aria-label="Hlavné menu" style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}>{TABS.map(([k, t, I]) => <button key={k} aria-current={cur === k ? 'page' : undefined} className={`grid justify-items-center gap-0.5 pt-1.5 pb-1.5 text-[.74rem] font-semibold ${cur === k ? 'text-acc' : 'text-mut'}`} onClick={() => go(k)}><span className="nvi"><I size={24} strokeWidth={cur === k ? 2.5 : 2} /></span>{t}</button>)}</nav></div>}<Toaster /></ExerciseProvider>
}
