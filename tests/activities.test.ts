import { beforeEach, expect, it } from 'vitest'
import { autoLog, loggable, logActivities, titleOf, untouched } from '../src/db/activities'
import { alive, db, put, remove } from '../src/db/db'
import type { Activity } from '../src/db/types'
import { discardSession, logSport } from '../src/db/workout'

const ago = (d: number, h = 11) => { const x = new Date(); x.setDate(x.getDate() - d); x.setHours(h, 0, 0, 0); return x.toISOString() }
const act = (id: string, f: Partial<Activity> = {}) => put('activities', { id, source: 'garmin', sport: 'crossfit', name: 'Cardio', started_at: ago(2), duration_s: 2400, distance_m: null, ascent_m: null, floors: null, avg_hr: 140, max_hr: 170, hr_source: 'unknown', calories: null, te_aerobic: null, te_anaerobic: null, load: null, data: { type: 'indoor_cardio' }, session_id: null, hidden: false, ...f })
const ses = async () => alive(await db.sessions.toArray())
beforeEach(async () => { for (const t of [db.activities, db.sessions, db.meta]) await t.clear() })

it('Cardio je CrossFit, zapíše sa raz a s časom z hodiniek', async () => {
  await act('garmin:1', { sport: 'other' }); await act('garmin:2', { sport: 'other', name: 'Spacince Running', started_at: ago(3) }); expect(await autoLog()).toBe(2); expect(await autoLog()).toBe(0)
  const s = (await ses()).find(x => x.id === 'act:garmin:1')!; expect(s).toMatchObject({ sport: 'crossfit', title: 'CrossFit', status: 'done', started_at: ago(2) }); expect(Date.parse(s.ended_at!) - Date.parse(s.started_at)).toBe(2_400_000); expect(untouched(s)).toBe(true); expect((await db.activities.get('garmin:2'))!.sport).toBe('other')
})
it('posilňovanie, krátke a staré sa samé nezapíšu, staré na požiadanie áno', async () => {
  await act('a', { sport: 'strength' }); await act('b', { duration_s: 360 }); await act('c', { started_at: ago(40) }); expect(await autoLog()).toBe(0); expect((await loggable()).map(x => x.id)).toEqual(['c']); expect(await logActivities(await loggable())).toBe(1)
})
it('ručný záznam z toho dňa sa iba prepojí, zmazaný sa nevráti', async () => {
  await logSport('crossfit', 'Fran', 60, new Date(ago(2, 18)), ''); await act('a'); expect(await autoLog()).toBe(0); expect(await ses()).toHaveLength(1); expect((await db.activities.get('a'))!.session_id).toBe((await ses())[0].id)
  await act('b', { started_at: ago(5) }); expect(await autoLog()).toBe(1); await discardSession('act:b'); expect(await autoLog()).toBe(0); expect(await ses()).toHaveLength(1)
})
it('dve aktivity a jeden ručný záznam: radšej nič, dve aktivity bez záznamu: dva tréningy', async () => {
  await logSport('crossfit', 'WOD', 60, new Date(ago(2, 18)), ''); await act('a'); await act('b', { started_at: ago(2, 15) }); expect(await autoLog()).toBe(0); expect(await ses()).toHaveLength(1)
  await remove('sessions', (await ses())[0].id); expect(await autoLog()).toBe(2)
})
it('počas bežiaceho tréningu sa nezapisuje', async () => { await put('sessions', { id: 'x', template_id: null, sport: 'strength', title: 'Upper', status: 'active', started_at: ago(2), ended_at: null, note: '', gym_id: null, data: {} }); await act('a'); expect(await autoLog()).toBe(0) })
it('názvy', () => { expect([['Bratislava Running', 'run'], ['Floor Climb', 'stairs'], ['Cardio', 'crossfit'], ['Valaska Dubova Hiking', 'walk'], ['', 'swim'], ['Murph', 'crossfit']].map(([name, sport]) => titleOf({ name, sport: sport as 'run' }))).toEqual(['Beh, Bratislava', 'Schody', 'CrossFit', 'Túra, Valaska Dubova', 'Plávanie', 'Murph']) })
