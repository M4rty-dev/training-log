import type { Event, PlanDay, Template, TemplateExercise } from '../db/types'

/** Predvolený týždeň zo zadania. Id sú pevné, aby sa na dvoch zariadeniach nevytvoril dvakrát. */
const T: [string, string, string, [string, number, number, number, number, number][]][] = [
  ['upper-a', 'Upper Body A', '', [['incline-db-press', 3, 6, 10, 2, 180], ['lat-pulldown', 3, 8, 12, 2, 150], ['chest-supported-row', 2, 8, 12, 2, 150], ['cable-lateral-raise', 3, 12, 20, 2, 120], ['incline-db-curl', 2, 10, 15, 2, 120], ['overhead-cable-ext', 2, 10, 15, 2, 120], ['reverse-pec-deck', 2, 12, 20, 2, 90], ['cable-crunch', 2, 10, 15, 2, 90]]],
  ['upper-b', 'Upper Body B', '', [['machine-chest-press', 3, 6, 10, 2, 180], ['neutral-pulldown', 2, 8, 12, 2, 150], ['seated-cable-row', 3, 8, 12, 2, 150], ['pec-deck', 2, 10, 15, 2, 120], ['cable-lateral-raise', 3, 12, 20, 2, 120], ['preacher-curl', 2, 10, 15, 2, 120], ['hammer-curl', 2, 10, 15, 2, 120], ['triceps-pushdown', 2, 10, 15, 2, 120]]],
  ['arms-shoulders', 'Arms & Shoulders', 'Voliteľný tréning', [['cable-lateral-raise', 2, 12, 20, 2, 90], ['reverse-pec-deck', 2, 12, 20, 2, 90], ['preacher-curl', 2, 10, 15, 2, 90], ['overhead-cable-ext', 2, 10, 15, 2, 90], ['wrist-curl', 2, 12, 20, 2, 60]]],
]
const D: [number, PlanDay['sport'], string, string | null, boolean][] = [
  [0, 'crossfit', 'CrossFit', null, false], [1, 'strength', 'Upper Body A', 'upper-a', false], [2, 'crossfit', 'CrossFit', null, false], [3, 'strength', 'Upper Body B', 'upper-b', false],
  [3, 'swim', 'Ľahké plávanie 20–30 min', null, true], [4, 'crossfit', 'CrossFit', null, false], [5, 'stairs', 'Schodový tréning', null, false], [5, 'strength', 'Arms & Shoulders', 'arms-shoulders', true], [6, 'rest', 'Regenerácia', null, false],
]
/** Starý dátum: čokoľvek, čo si neskôr upravíš, má prednosť aj pri synchronizácii. */
const old = { updated_at: '2020-01-01T00:00:00.000Z', deleted: false, dirty: 1 as const }
export const seedTemplates: Template[] = T.map(([id, name, note], sort) => ({ id, name, note, sort, ...old }))
export const seedTemplateExercises: TemplateExercise[] = T.flatMap(([id, , , ex]) => ex.map(([exercise_id, sets, rep_min, rep_max, target_rir, rest_s], position) => ({ id: `${id}-${position + 1}`, template_id: id, exercise_id, position, sets, rep_min, rep_max, target_rir, rest_s, superset: false, note: '', ...old })))
export const seedPlanDays: PlanDay[] = D.map(([weekday, sport, title, template_id, optional], i) => ({ id: `day-${i + 1}`, weekday, position: i, sport, title, template_id, optional, ...old }))

/** Behy do schodov 2027, iba Bratislava. Termíny overené 25. 12. 2026 (racemeter.sk, towerrunningslovakia.sk, all-sportevents.eu). */
const RUNS: [string, string, string, number | null, string][] = [
  ['aupark-2027', 'Aupark Tower Run', '2027-01-23', 20, ''], ['lakeside-2027', 'Lakeside Park Run', '2027-02-27', null, ''], ['polus-2027', 'Polus Tower Run', '2027-04-17', 19, '416 schodov'],
  ['horsky-2027', 'Horský Park Sprint', '2027-05-29', null, '242 schodov, prevýšenie 38 m'], ['ufo-2027', 'UFO Vertical Sprint', '2027-06-26', 23, '430 schodov, prevýšenie 95 m'], ['nivy-2027', 'Nivy Tower Run', '2027-10-16', null, ''],
]
export const seedEvents: Event[] = RUNS.map(([id, title, held_on, floors, note]) => ({ id, title, held_on, place: 'Bratislava', discipline: 'stairs', floors, previous_s: id === 'polus-2027' ? 311 : null, goal_s: id === 'polus-2027' ? 240 : null, result_s: null, taper_days: 5, note, ...old }))
/** Hasičské súťaže na celom Slovensku. Termíny 2027 zatiaľ nikto nezverejnil, toto sú kolá z roku 2026 na orientáciu. */
export const FIRE_2026: [string, string][] = [['Železný hasič Špačince', '9. 5.'], ['Hradný Železný Hasič', '16. 5.'], ['TFA Slovakia, Banská Bystrica', '13. 6.'], ['Sielnica', '29. 8.'], ['Liptovská Teplička', '19. 9.'], ['Horehronský pohár TFA', '3. 10.'], ['Memoriál Jaroslava Mendera', '12. 12.']]
export const FIRE_LINKS: [string, string, string][] = [['SLŽH', 'Slovenská liga železných hasičov', 'https://slzh.sk/sutaze'], ['TFA, FCC, SLŽH', 'zeleznyhasic.sk, spoločný kalendár', 'https://zeleznyhasic.sk/kalendar'], ['TFA a hasičský šport', 'hasicskysport.sk, aj zahraničie', 'https://hasicskysport.sk/hasicske-sutaze']]
