import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { CLOUD, SUPABASE_KEY, SUPABASE_URL } from '../config'
import { onChange } from './db'
import { syncOnce, type Remote } from './sync'

export const sb: SupabaseClient | null = CLOUD ? createClient(SUPABASE_URL, SUPABASE_KEY) : null
const remote: Remote = {
  user: async () => (await sb!.auth.getSession()).data.session?.user.id ?? null,
  push: async (t, rows, onConflict) => { const { error } = await sb!.from(t).upsert(rows, { onConflict }); if (error) throw error },
  pull: async (t, since, from, limit) => { const { data, error } = await sb!.from(t).select('*').not('user_id', 'is', null).gt('synced_at', since).order('synced_at').order('id').range(from, from + limit - 1); if (error) throw error; return data },
}
export type SyncState = 'off' | 'idle' | 'busy' | 'offline' | 'error'
let state: SyncState = CLOUD ? 'idle' : 'off', running: Promise<void> | null = null, again = false, timer = 0
const subs = new Set<() => void>()
export const syncState = { get: () => state, sub: (f: () => void) => { subs.add(f); return () => { subs.delete(f) } } }
const set = (s: SyncState) => { state = s; subs.forEach(f => f()) }
export const sync = (): Promise<void> => {
  if (!sb) return Promise.resolve(); if (!navigator.onLine) { set('offline'); return Promise.resolve() } if (running) { again = true; return running }
  running = (async () => { set('busy'); try { do { again = false; await syncOnce(remote) } while (again); set('idle') } catch (e) { console.warn('sync', e); set(navigator.onLine ? 'error' : 'offline') } finally { running = null } })(); return running
}
if (sb) {
  onChange(() => { clearTimeout(timer); timer = window.setTimeout(sync, 2500) }); addEventListener('online', sync); addEventListener('offline', () => set('offline'))
  document.addEventListener('visibilitychange', () => { if (!document.hidden) sync() }); setInterval(() => { if (!document.hidden && state !== 'idle') sync() }, 60_000)
}
