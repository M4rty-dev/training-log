// Prepojenie s Garminom. Volá ju iba prihlásená appka, kľúč sa do appky nikdy nevracia.
import { createClient } from 'npm:@supabase/supabase-js@2'
import { GarminError, connect, pullActivities, pullDays } from './garmin.ts'

const HEAD = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info', 'Access-Control-Allow-Methods': 'POST', 'Content-Type': 'application/json' }
const reply = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: HEAD })
const secret = () => { let k: string | undefined; try { k = JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') ?? '')['default'] } catch { /* starší projekt */ } return k ?? Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')! }
const iso = (t: number) => new Date(t).toISOString().slice(0, 10), DAY = 864e5

Deno.serve(async req => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: HEAD })
  if (req.method !== 'POST') return reply({ error: 'POST' }, 405)
  const db = createClient(Deno.env.get('SUPABASE_URL')!, secret(), { auth: { persistSession: false } })
  const { data: who } = await db.auth.getUser((req.headers.get('authorization') ?? '').replace(/^Bearer /i, '')), user = who.user?.id
  if (!user || who.user?.is_anonymous) return reply({ error: 'Najprv sa prihlás.' }, 401)
  let b: { action?: string; key?: unknown; days?: unknown }; try { b = JSON.parse((await req.text()).slice(0, 5000)) } catch { return reply({ error: 'Zlá požiadavka.' }, 400) }
  const state = async (x: Record<string, unknown>) => { const { error } = await db.from('garmin_state').upsert({ user_id: user, ...x }); if (error) throw error }
  const must = <T>(r: { data: T; error: unknown }) => { if (r.error) throw r.error; return r.data }
  try {
    if (b.action === 'connect') {
      const key = typeof b.key === 'string' ? b.key.trim() : ''; if (key.length < 16 || key.length > 4000 || /\s/.test(key)) return reply({ error: 'Toto nevyzerá ako Garmin kľúč.' }, 400)
      await connect(key); must(await db.rpc('garmin_key_set', { p_user: user, p_key: key })); await state({ connected: true, error: null, fails: 0 }); return reply({ ok: true })
    }
    if (b.action === 'disconnect') { must(await db.rpc('garmin_key_drop', { p_user: user })); await state({ connected: false, error: null, fails: 0 }); return reply({ ok: true }) }
    if (b.action !== 'sync') return reply({ error: 'Neznáma akcia.' }, 400)

    const key = must(await db.rpc('garmin_key_get', { p_user: user })) as string | null; if (!key) return reply({ error: 'Garmin nie je prepojený.' }, 409)
    const s = must(await db.from('garmin_state').select('*').eq('user_id', user).maybeSingle()) as { last_ok: string | null; last_try: string | null; fails: number; days_back: number } | null, now = Date.now()
    /* odstup: minúta po poslednom pokuse, po chybách dlhšie (2, 4, 8 … najviac 60 minút) */
    const gap = Math.min(60, 2 ** (s?.fails ?? 0)) * 60_000; if (s?.last_try && now - Date.parse(s.last_try) < gap) return reply({ error: 'Pred chvíľou to už bežalo, skús o pár minút.', wait: true }, 429)
    const ask = Number(b.days), days = Number.isInteger(ask) && ask >= 1 && ask <= 365 ? ask : s?.last_ok ? Math.min(365, Math.ceil((now - Date.parse(s.last_ok)) / DAY) + 3) : s?.days_back ?? 30, from = iso(now - days * DAY), to = iso(now + DAY / 2)
    await state({ last_try: new Date(now).toISOString() })
    try {
      const c = await connect(key), acts = await pullActivities(c, from, to), dd = await pullDays(c, from, to), at = new Date().toISOString()
      /* VO2max z aktivity, keď ho denný súhrn nemá */
      for (const a of acts) if (a.vo2) { const d = dd.find(x => x.id === a.started_at.slice(0, 10)); if (d && d.vo2max === null) d.vo2max = a.vo2 }
      let added = 0
      /* existujúca aktivita sa neprepisuje, aby sa nestratilo tvoje prepojenie ani zdroj tepu */
      for (let i = 0; i < acts.length; i += 200) added += (must(await db.from('activities').upsert(acts.slice(i, i + 200).map(({ vo2: _, ...a }) => ({ ...a, user_id: user, updated_at: at })), { onConflict: 'user_id,id', ignoreDuplicates: true }).select('id')) as unknown[]).length
      for (let i = 0; i < dd.length; i += 200) must(await db.from('watch_days').upsert(dd.slice(i, i + 200).map(d => ({ ...d, user_id: user, updated_at: at }))))
      await state({ connected: true, last_ok: at, error: null, fails: 0 }); await db.from('garmin_runs').insert({ user_id: user, ok: true, activities: added, days: dd.length }); return reply({ ok: true, activities: added, days: dd.length })
    } catch (e) {
      const msg = e instanceof GarminError ? e.message : 'Uloženie sa nepodarilo'; if (!(e instanceof GarminError)) console.error('garmin sync', (e as Error)?.message)
      await state({ error: msg, fails: Math.min(10, (s?.fails ?? 0) + 1), ...(e instanceof GarminError && e.status === 401 ? { connected: false } : {}) }); await db.from('garmin_runs').insert({ user_id: user, ok: false, message: msg }); return reply({ error: msg }, 502)
    }
  } catch (e) { if (e instanceof GarminError) return reply({ error: e.message }, e.status === 401 ? 400 : 502); console.error('garmin', (e as { message?: string })?.message); return reply({ error: 'Server mal chybu, skús neskôr.' }, 500) }
})
