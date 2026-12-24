import type { Table } from 'dexie'
import { isoDay } from '../logic/dates'
import { SYNCED, alive, changed, db, stamp, type SyncedTable } from './db'
import type { Row } from './types'

export const exportAll = async () => JSON.stringify({ app: 'training-log', version: 1, exported_at: new Date().toISOString(), data: Object.fromEntries(await Promise.all(SYNCED.map(async t => [t, (await (db[t] as unknown as Table<Row>).toArray()).filter(x => !x.deleted).map(({ dirty: _, base_at: __, ...x }) => x)]))) }, null, 1)

const REQUIRED: Partial<Record<(typeof SYNCED)[number], string[]>> = { templates: ['name'], template_exercises: ['template_id', 'exercise_id'], sessions: ['title', 'status', 'started_at'], workout_exercises: ['session_id', 'exercise_id'], workout_sets: ['workout_exercise_id'], plan_days: ['weekday', 'sport'], body_measurements: ['kind', 'value'] }
type Data = Partial<Record<SyncedTable, Row[]>>
export interface Preview { data: Data; exported_at: string; sessions: number; add: number; update: number; same: number }
/** Prečíta zálohu a spočíta, čo by sa stalo. Do databázy ešte nič nezapíše. */
export const readBackup = async (text: string): Promise<Preview> => {
  let o: { app?: string; version?: number; exported_at?: string; data?: Data }; try { o = JSON.parse(text) } catch { throw new Error('Súbor sa nedá prečítať.') }
  if (o.app !== 'training-log' || !o.data) throw new Error('Toto nie je záloha z tejto appky.')
  if ((o.version ?? 1) !== 1) throw new Error('Záloha je z novšej verzie appky. Najprv appku aktualizuj.')
  const p: Preview = { data: {}, exported_at: o.exported_at ?? '', sessions: 0, add: 0, update: 0, same: 0 }
  for (const t of SYNCED) {
    const rows = o.data[t] ?? []; if (!Array.isArray(rows)) throw new Error('Záloha je poškodená.')
    for (const x of rows) { if (typeof x?.id !== 'string' || x.id.length > 80 || Number.isNaN(Date.parse(x.updated_at)) || REQUIRED[t]?.some(k => (x as unknown as Record<string, unknown>)[k] === undefined)) throw new Error('Záloha je poškodená.'); const mine = await (db[t] as unknown as Table<Row, string>).get(x.id); if (!mine) { p.add++; if (t === 'sessions') p.sessions++ } else if (Date.parse(x.updated_at) > Date.parse(mine.updated_at)) p.update++; else p.same++ }
    p.data[t] = rows
  }
  return p
}
/** Spojí zálohu s tým, čo v telefóne je. Pri rovnakom id vyhrá novšia verzia. */
export const applyBackup = async (p: Preview) => {
  await db.transaction('rw', SYNCED.map(t => db[t] as unknown as Table), async () => { for (const t of SYNCED) for (const x of p.data[t] ?? []) { const table = db[t] as unknown as Table<Row, string>, mine = await table.get(x.id); if (!mine || Date.parse(x.updated_at) > Date.parse(mine.updated_at)) await table.put({ ...stamp(), ...x, deleted: false, dirty: 1, ...(mine?.base_at ? { base_at: mine.base_at } : {}) }) } })
  changed(); return p.add + p.update
}
export const importAll = async (text: string) => applyBackup(await readBackup(text))

/** Jeden riadok = jedna séria. Bodkočiarka a čiarka v číslach, aby to slovenský Excel otvoril správne. */
export const exportCsv = async (name: (id: string) => string) => {
  const s = new Map(alive(await db.sessions.toArray()).filter(x => x.status === 'done').map(x => [x.id, x])), w = new Map(alive(await db.workout_exercises.toArray()).map(x => [x.id, x]))
  const cell = (v: unknown) => { const t = v === null || v === undefined ? '' : typeof v === 'number' ? String(v).replace('.', ',') : String(v); return /^[=+\-@\t]/.test(t) && typeof v !== 'number' ? `"'${t.replaceAll('"', '""')}"` : /[;"\n]/.test(t) ? `"${t.replaceAll('"', '""')}"` : t }
  const rows = alive(await db.workout_sets.toArray()).flatMap(x => { const e = w.get(x.workout_exercise_id), y = e && s.get(e.session_id); return y && x.done ? [{ at: y.started_at, p: e.position * 100 + x.position, r: [isoDay(new Date(y.started_at)), y.title, name(e.exercise_id), x.position + 1, x.type, x.weight_kg, x.reps, x.rir, x.seconds, x.meters] }] : [] }).sort((a, b) => a.at.localeCompare(b.at) || a.p - b.p)
  return '\ufeff' + [['datum', 'trening', 'cvik', 'seria', 'typ', 'kg', 'opakovania', 'rir', 'sekundy', 'metre'], ...rows.map(r => r.r)].map(r => r.map(cell).join(';')).join('\r\n')
}
