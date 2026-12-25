import { beforeEach, expect, it } from 'vitest'
import { seedEvents } from '../src/data/plan'
import { db, patch, put, season2027 } from '../src/db/db'

const polus = () => ({ ...seedEvents.find(e => e.id === 'polus-2027')!, held_on: '2027-01-28', place: '' })
beforeEach(async () => { await db.events.clear(); await db.meta.clear() })

it('doplní šesť výbehov a posunie starý termín Polusu', async () => {
  await db.events.put(polus()); await season2027(); await season2027()
  expect((await db.events.toArray()).map(e => e.held_on).sort()).toEqual(['2027-01-23', '2027-02-27', '2027-04-17', '2027-05-29', '2027-06-26', '2027-10-16'])
  expect(await db.events.get('polus-2027')).toMatchObject({ held_on: '2027-04-17', previous_s: 311, goal_s: 240, place: 'Bratislava' })
})
it('upravené a zmazané súťaže nechá tak', async () => {
  await put('events', { ...polus(), held_on: '2027-05-01' }); const other = seedEvents.find(e => e.id !== 'polus-2027')!; await put('events', { ...other }); await patch('events', other.id, { deleted: true }); await season2027()
  expect((await db.events.get('polus-2027'))!.held_on).toBe('2027-05-01'); expect((await db.events.get(other.id))!.deleted).toBe(true)
})
