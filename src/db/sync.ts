import type { Table } from 'dexie'
import { DEFAULT_SETTINGS, SYNCED, db, getMeta, patch, put, seed, setMeta, type SyncedTable } from './db'
import type { Conflict, Row } from './types'

/** Čo synchronizácia potrebuje od servera. V testoch sa dá nahradiť skutočným Postgresom v pamäti. */
export interface Remote {
  user: () => Promise<string | null>
  push: (table: SyncedTable, rows: Record<string, unknown>[], conflict: string) => Promise<void>
  pull: (table: SyncedTable, since: string, from: number, limit: number) => Promise<Record<string, unknown>[]>
}
const PAGE = 500, OVERLAP = 120_000
const conflict = (t: SyncedTable) => t === 'exercises' || t === 'exercise_muscles' ? 'id' : 'user_id,id'
const newer = (a: string, b: string) => Date.parse(a) > Date.parse(b)

export const syncOnce = async (r: Remote) => {
  const user = await r.user(); if (!user) return { pushed: 0, pulled: 0 }
  const owner = await getMeta<string>('owner'); let pushed = 0, pulled = 0
  if (owner && owner !== user) await wipe() /* na tomto telefóne sa prihlásil niekto iný */
  if (owner !== user) await setMeta('owner', user)
  /* najprv stiahnuť, potom poslať: len tak sa dá zistiť, že ten istý záznam medzitým zmenilo iné zariadenie */
  for (const t of SYNCED) {
    const table = db[t] as unknown as Table<Row, string>, key = 'cursor:' + t, cur = (await getMeta<string>(key)) ?? '1970-01-01T00:00:00Z'
    /* kurzor sa prekrýva o dve minúty, aby neušiel riadok zapísaný súbežne */
    const since = new Date(Math.max(0, Date.parse(cur) - OVERLAP)).toISOString(); let last = cur
    for (let from = 0; ; from += PAGE) {
      const rows = await r.pull(t, since, from, PAGE)
      await db.transaction('rw', table, db.conflicts, async () => {
        for (const { user_id: _, synced_at, ...x } of rows) { const n = { ...x, dirty: 0, base_at: x.updated_at } as unknown as Row, mine = await table.get(n.id); if (mine) await note(t, mine, n); if (!mine || newer(n.updated_at, mine.updated_at)) { await table.put(n); pulled++ } if (newer(synced_at as string, last)) last = synced_at as string }
      })
      if (rows.length < PAGE) break
    }
    await setMeta(key, last)
  }
  for (const t of SYNCED) {
    const table = db[t] as unknown as Table<Row, string>
    for (;;) {
      const rows = await table.where('dirty').equals(1).limit(PAGE).toArray(); if (!rows.length) break
      await r.push(t, rows.map(({ dirty: _, base_at: __, ...x }) => ({ ...x, user_id: user })), conflict(t)); pushed += rows.length
      /* ak sa riadok medzitým znova zmenil, ostáva označený na odoslanie */
      await db.transaction('rw', table, async () => { for (const x of rows) { const y = await table.get(x.id); if (y && y.updated_at === x.updated_at) await table.update(x.id, { dirty: 0, base_at: x.updated_at }); else if (y) await table.update(x.id, { base_at: x.updated_at }) } })
    }
  }
  await setMeta('synced', Date.now())
  return { pushed, pulled }
}
const SEED = Date.parse('2020-01-01T00:00:00Z')
const flat = (v: unknown): string => v && typeof v === 'object' ? Array.isArray(v) ? `[${v.map(flat)}]` : `{${Object.entries(v).sort(([p], [q]) => p.localeCompare(q)).map(([k, y]) => k + ':' + flat(y))}}` : JSON.stringify(v) ?? ''
const same = (a: Row, b: Row) => { const x = a as unknown as Record<string, unknown>, y = b as unknown as Record<string, unknown>; return Object.keys(x).every(k => ['updated_at', 'dirty', 'base_at'].includes(k) || !(k in y) || flat(x[k]) === flat(y[k]) || (k.endsWith('_at') && Date.parse(x[k] as string) === Date.parse(y[k] as string))) }
/** Vyhrá novšia verzia, ale tá druhá sa nezahodí. Ostane v Profile, odkiaľ sa dá vrátiť. */
const note = async (t: SyncedTable, mine: Row, theirs: Row) => {
  if (!mine.dirty || same(mine, theirs) || (mine.base_at && Date.parse(mine.base_at) === Date.parse(theirs.updated_at))) return
  const server = newer(theirs.updated_at, mine.updated_at), lost = server ? mine : theirs; if (Date.parse(lost.updated_at) <= SEED) return
  await db.conflicts.put({ id: `${t}:${mine.id}`, table: t, lost, from: server ? 'device' : 'server', at: Date.now() })
}
export const restoreConflict = async (c: Conflict) => { const { dirty: _, base_at: __, updated_at: ___, deleted, ...x } = c.lost, t = c.table as SyncedTable; await put(t, x); if (deleted) await patch(t, c.lost.id, { deleted: true }); await db.conflicts.delete(c.id) }
/** Zmaže všetko v tomto zariadení a vráti predvolený plán. */
export const wipe = async () => { await db.transaction('rw', db.tables, async () => { for (const t of db.tables) await t.clear(); await seed(db) }) }
export { DEFAULT_SETTINGS }
