import { ChartNoAxesColumn, Dumbbell, House, User } from 'lucide-react'
import { useEffect, useState } from 'react'
import { sb, sync } from './db/cloud'
import { autoLog } from './db/activities'
import { db, season2027 } from './db/db'
import { autoGarmin } from './db/garmin'
import { syncPhotos } from './db/photos'
import { Active, MiniActive } from './screens/Active'
import { Body, Food } from './screens/Body'
import { Calendar } from './screens/Calendar'
import { Diag } from './screens/Diag'
import { Events } from './screens/Events'
import { ExerciseDetail } from './screens/Exercise'
import { ActivityDetail, GarminPage } from './screens/Garmin'
import { Goals, TestPage } from './screens/Goals'
import { Gyms } from './screens/Gyms'
import { Home } from './screens/Home'
import { Login } from './screens/Login'
import { Balance, MuscleDetail } from './screens/Muscles'
import { Periods } from './screens/Periods'
import { Photos } from './screens/Photos'
import { Exercises, TemplateEdit, WeekPlan } from './screens/Plans'
import { Prep } from './screens/Prep'
import { Profile } from './screens/Profile'
import { Recovery } from './screens/Recovery'
import { SessionDetail } from './screens/Session'
import { Settings } from './screens/Settings'
import { Coach, Lab, LabDetail, Learn } from './screens/Smart'
import { Crossfit, Fire, Stairs, Swim } from './screens/Sports'
import { Stats } from './screens/Stats'
import { Train } from './screens/Train'
import { ExerciseProvider, go, useRoute, useSettings } from './ui/hooks'
import { Guard, Toaster } from './ui/kit'

const TABS = [['', 'Domov', House], ['trening', 'Tréning', Dumbbell], ['statistiky', 'Štatistiky', ChartNoAxesColumn], ['profil', 'Profil', User]] as const
const PARENT: Record<string, string> = { plany: 'trening', sablona: 'trening', cvik: 'trening', priprava: 'trening', kalendar: 'statistiky', zaznam: 'statistiky', sval: 'statistiky', vyvazenost: 'statistiky', obdobia: 'statistiky', schody: 'statistiky', hasici: 'statistiky', plavanie: 'statistiky', crossfit: 'statistiky', coach: 'statistiky', lab: 'statistiky', ciele: 'profil', test: 'profil', sutaze: 'profil', regeneracia: 'profil', strava: 'profil', garmin: 'profil', aktivita: 'profil', telo: 'profil', fotky: 'profil', ucenie: 'profil', posilnovne: 'profil', nastavenia: 'profil', diagnostika: 'profil' }
const Screen = ({ r }: { r: string[] }) => { const [a, b = '', c = ''] = r; switch (a) { case 'trening': return <Train />; case 'plany': return b === 'cviky' ? <Exercises /> : b === 'ciele' ? <Goals /> : b === 'sablony' ? <Train /> : <WeekPlan />; case 'ciele': return <Goals />; case 'strava': return <Food />; case 'sablona': return <TemplateEdit id={b} />; case 'cvik': return <ExerciseDetail id={b} />; case 'statistiky': return <Stats tab={b} />; case 'zaznam': return <SessionDetail id={b} fresh={c === 'hotovo'} />; case 'profil': return <Profile />; case 'nastavenia': return <Settings />; case 'aktivny': return <Active />; case 'priprava': return <Prep id={b} />; case 'sval': return <MuscleDetail id={b} />; case 'vyvazenost': return <Balance />; case 'regeneracia': return <Recovery />; case 'garmin': return <GarminPage />; case 'aktivita': return <ActivityDetail id={b} />; case 'test': return <TestPage id={b} />; case 'sutaze': return <Events />; case 'telo': return <Body />; case 'fotky': return <Photos />; case 'kalendar': return <Calendar />; case 'obdobia': return <Periods />; case 'schody': return <Stairs />; case 'hasici': return <Fire />; case 'plavanie': return <Swim />; case 'crossfit': return <Crossfit />; case 'coach': return <Coach />; case 'lab': return b ? <LabDetail id={b} /> : <Lab />; case 'ucenie': return <Learn id={b} />; case 'posilnovne': return <Gyms />; case 'diagnostika': return <Diag />; default: return <Home /> } }

/** Po otvorení: odoslať a stiahnuť zmeny, potom fotky, potom Garmin. */
const open = async () => { await sync(); await season2027(); await sync(); await syncPhotos(); await autoGarmin(); if (await db.activities.count()) { await autoLog(); await sync() } }
export const App = () => {
  const r = useRoute(), { theme } = useSettings(), [user, setUser] = useState<boolean | null>(sb ? null : true), path = r.join('/')
  useEffect(() => { document.documentElement.dataset.theme = theme; document.querySelector('meta[name=theme-color]')?.setAttribute('content', theme === 'dark' ? '#000000' : '#ffffff') }, [theme])
  useEffect(() => { if (!sb) return void season2027(); void sb.auth.getSession().then(({ data }) => { setUser(!!data.session); if (data.session) void open() }); const { data } = sb.auth.onAuthStateChange((e, s) => { setUser(!!s); if (e === 'SIGNED_IN' && s) setTimeout(open, 0) }); return () => data.subscription.unsubscribe() }, [])
  useEffect(() => { scrollTo(0, 0) }, [path])
  if (user === null) return null; if (!user) return <Login />
  const cur = path === 'plany/ciele' ? 'profil' : PARENT[r[0]] ?? r[0], full = r[0] === 'aktivny', key = r.slice(0, 2).join('/')
  return <ExerciseProvider><Guard key={key}><Screen r={r} /></Guard>{!full && <div className="dock"><MiniActive /><nav className="nav glass" aria-label="Hlavné menu">{TABS.map(([k, t, I]) => <button key={k} aria-current={cur === k ? 'page' : undefined} onClick={() => go(k)}><I size={23} strokeWidth={cur === k ? 2.5 : 2} />{t}</button>)}</nav></div>}<Toaster /></ExerciseProvider>
}
