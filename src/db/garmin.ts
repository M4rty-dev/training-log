import { useSyncExternalStore } from 'react'
import { autoLink, autoLog } from './activities'
import { sb, sync } from './cloud'

export interface GarminState { connected: boolean; days_back: number; last_ok: string | null; last_try: string | null; error: string | null; fails: number }
export interface GarminRun { id: number; at: string; ok: boolean; activities: number; days: number; message: string | null }
let state: GarminState | null | undefined, busy = false; const subs = new Set<() => void>(), snap = { v: { state, busy } }
const emit = () => { snap.v = { state, busy }; subs.forEach(f => f()) }
export const useGarmin = () => useSyncExternalStore(f => { subs.add(f); return () => { subs.delete(f) } }, () => snap.v)
export const loadGarmin = async () => { if (!sb) return; const { data, error } = await sb.from('garmin_state').select('connected,days_back,last_ok,last_try,error,fails').maybeSingle(); if (!error) { state = data; emit() } }
export const garminRuns = async () => { const r = await sb!.from('garmin_runs').select('*').order('at', { ascending: false }).limit(20); return (r.data ?? []) as GarminRun[] }
const call = async (body: Record<string, unknown>) => { const { data, error } = await sb!.functions.invoke('garmin', { body }); if (!error) return data as { activities?: number; days?: number }; let m = 'Server neodpovedá. Skontroluj internet.'; try { m = ((await (error as { context?: Response }).context?.json()) as { error?: string })?.error ?? m } catch { /* bez tela */ } throw new Error(m) }
const run = async <T>(f: () => Promise<T>) => { busy = true; emit(); try { return await f() } finally { busy = false; await loadGarmin(); emit() } }
export const connectGarmin = (key: string) => run(async () => { await call({ action: 'connect', key }) })
export const dropGarmin = () => run(async () => { await call({ action: 'disconnect' }) })
export const syncGarmin = (days?: number) => run(async () => { const r = await call({ action: 'sync', ...(days ? { days } : {}) }); await sync(); const linked = await autoLink(), logged = await autoLog(); return { ...r, linked, logged } })
/** Pri otvorení appky, najviac raz za 3 hodiny. Nič nebeží, kým appku nepoužívaš, preto to nič nestojí. */
export const autoGarmin = async () => { await loadGarmin(); if (state?.connected && !busy && navigator.onLine && Date.now() - Date.parse(state.last_ok ?? '1970-01-01') > 3 * 36e5) try { await syncGarmin() } catch { /* stav a chyba sú v Profile */ } }
