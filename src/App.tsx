import { CalendarDays, ChartNoAxesColumn, Dumbbell, House, User } from 'lucide-react'
import { useEffect, useState } from 'react'
import { sb, sync } from './db/cloud'
import { Active, MiniActive } from './screens/Active'
import { Home } from './screens/Home'
import { Login } from './screens/Login'
import { Plans, TemplateEdit } from './screens/Plans'
import { Profile } from './screens/Profile'
import { ExerciseDetail, SessionDetail, Stats } from './screens/Stats'
import { Train } from './screens/Train'
import { ExerciseProvider, go, useRoute, useSettings } from './ui/hooks'
import { Toaster } from './ui/kit'

const TABS = [['', 'Domov', House], ['trening', 'Tréning', Dumbbell], ['plany', 'Plány', CalendarDays], ['statistiky', 'Štatistiky', ChartNoAxesColumn], ['profil', 'Profil', User]] as const
const PARENT: Record<string, string> = { sablona: 'plany', cvik: 'plany', zaznam: 'statistiky' }
const Screen = ({ r }: { r: string[] }) => { const [a, b = '', c = ''] = r; switch (a) { case 'trening': return <Train />; case 'plany': return <Plans tab={b} />; case 'sablona': return <TemplateEdit id={b} />; case 'cvik': return <ExerciseDetail id={b} />; case 'statistiky': return <Stats tab={b} />; case 'zaznam': return <SessionDetail id={b} fresh={c === 'hotovo'} />; case 'profil': return <Profile />; case 'aktivny': return <Active />; default: return <Home /> } }

export const App = () => {
  const r = useRoute(), { theme } = useSettings(), [user, setUser] = useState<boolean | null>(sb ? null : true), path = r.join('/')
  useEffect(() => { document.documentElement.dataset.theme = theme; document.querySelector('meta[name=theme-color]')?.setAttribute('content', theme === 'dark' ? '#000000' : '#eceef2') }, [theme])
  useEffect(() => { if (!sb) return; void sb.auth.getSession().then(({ data }) => { setUser(!!data.session); if (data.session) void sync() }); const { data } = sb.auth.onAuthStateChange((_, s) => setUser(!!s)); return () => data.subscription.unsubscribe() }, [])
  useEffect(() => { scrollTo(0, 0) }, [path])
  if (user === null) return null; if (!user) return <Login />
  const cur = PARENT[r[0]] ?? r[0], full = r[0] === 'aktivny'
  return <ExerciseProvider><Screen key={r.slice(0, 2).join('/')} r={r} />{!full && <div className="fixed inset-x-0 bottom-0 z-20"><MiniActive /><nav className="grid grid-cols-5 bg-s1 border-t border-s2" aria-label="Hlavné menu" style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}>{TABS.map(([k, t, I]) => <button key={k} aria-current={cur === k ? 'page' : undefined} className={`grid justify-items-center gap-0.5 pt-2 pb-2 text-[.76rem] font-semibold ${cur === k ? 'text-acc' : 'text-mut'}`} onClick={() => go(k)}><I size={25} strokeWidth={cur === k ? 2.5 : 2} />{t}</button>)}</nav></div>}<Toaster /></ExerciseProvider>
}
