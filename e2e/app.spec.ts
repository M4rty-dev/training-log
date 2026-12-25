import { expect, test, type Page } from '@playwright/test'

const errors: string[] = []
test.beforeEach(async ({ page }) => { errors.length = 0; page.on('pageerror', e => errors.push(e.message)); page.on('console', m => { if (m.type() === 'error') errors.push(m.text()) }) })
test.afterEach(() => { expect(errors).toEqual([]) })
const pad = (p: Page) => p.getByRole('dialog', { name: /Váha|Opakovania|Koľko/ })
const type = async (p: Page, v: string) => { for (const c of v) await pad(p).getByRole('button', { name: c, exact: true }).click() }
/** Zapíše sériu tak ako v gyme: váha, opakovania, RIR. */
const logSet = async (p: Page, card: string, n: number, w: string, r: string, rir: string) => {
  const c = p.getByRole('region', { name: card }); await c.getByRole('button', { name: `kg, séria ${n}`, exact: true }).click(); await type(p, w); await pad(p).getByRole('button', { name: 'Ďalej' }).click(); await type(p, r); await pad(p).getByRole('button', { name: 'Ďalej' }).click(); await pad(p).getByRole('button', { name: rir, exact: true }).click()
}
const startUpperA = async (p: Page) => { await p.goto('./#/trening'); await p.locator('section', { hasText: 'Upper Body A' }).getByRole('button', { name: /^Začať/ }).click(); await expect(p.getByRole('timer')).toHaveCount(0) }
const first = 'Incline Dumbbell Press'

test('celý tréning: zápis, pauza, obnovenie, dokončenie, história', async ({ page }) => {
  await startUpperA(page); const card = page.getByRole('region', { name: first })
  await logSet(page, first, 1, '22,5', '10', '2')
  await expect(card.getByRole('button', { name: 'Séria 1 hotová' })).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByRole('timer')).toContainText(/1:5\d|2:[0-5]\d|1:[0-4]\d/)
  await expect(card.getByRole('button', { name: 'kg, séria 2', exact: true })).toHaveText('22,5')
  await page.reload(); await expect(card.getByRole('button', { name: 'opak., séria 1' })).toHaveText('10'); await expect(page.getByRole('timer')).toBeVisible()
  await logSet(page, first, 2, '25', '8', '1'); await expect(card.getByText('Osobný rekord')).toHaveCount(0)
  await page.getByRole('button', { name: 'Zmenšiť tréning' }).click(); await page.getByRole('button', { name: /Pokračovať$/ }).first().click()
  await page.getByRole('button', { name: 'Dokončiť' }).click(); await page.getByRole('dialog').getByRole('button', { name: 'Dokončiť' }).click()
  await expect(page.getByRole('heading', { name: 'Tréning hotový' })).toBeVisible(); await expect(page.getByText('850 kg')).toBeVisible()
  await page.goto('./#/statistiky/historia'); await expect(page.getByText('Upper Body A')).toBeVisible()
  // druhý tréning: vidno minulé výsledky a rekord
  await startUpperA(page); await expect(card.getByText('22,5 × 10 @2')).toBeVisible(); await logSet(page, first, 1, '30', '8', '1'); await expect(card.getByText(/Osobný rekord/)).toBeVisible()
})
test('fajka na prázdnej sérii si vypýta iba to, čo chýba', async ({ page }) => {
  await startUpperA(page); const card = page.getByRole('region', { name: first }); await card.getByRole('button', { name: 'Séria 1 hotová' }).click()
  await expect(pad(page)).toBeVisible(); await expect(card.getByRole('button', { name: 'Séria 1 hotová' })).toHaveAttribute('aria-pressed', 'false')
})
test('pauza sa ráta z uloženého času, aj keď appka spala', async ({ page }) => {
  await page.clock.install(); await startUpperA(page); await logSet(page, first, 1, '20', '10', '2'); await page.clock.fastForward(60_000); const t = page.getByRole('timer'); await expect(t).toContainText('pauza')
  await t.getByRole('button', { name: 'Predĺžiť o 15 sekúnd' }).click(); await page.clock.fastForward(600_000); await expect(t).toContainText('po pauze'); await t.getByRole('button', { name: 'Ďalej' }).click(); await expect(t).toHaveCount(0)
})
test('pridanie, výmena, presun, superset a odstránenie cviku', async ({ page }) => {
  await page.goto('./#/trening'); await page.getByRole('button', { name: /Prázdny tréning/ }).click(); const d = page.getByRole('dialog')
  for (const n of ['Lat Pulldown', 'Face Pull']) { await page.getByRole('button', { name: 'Pridať cvik' }).click(); await d.getByRole('searchbox').fill(n.toLowerCase()); await d.getByRole('button', { name: new RegExp('^' + n) }).first().click(); await expect(page.getByRole('region', { name: n })).toBeVisible() }
  await page.getByRole('button', { name: 'Možnosti: Lat Pulldown' }).click(); await d.getByRole('button', { name: /Superset/ }).click(); await expect(page.getByText('Superset')).toHaveCount(2)
  await page.getByRole('button', { name: 'Možnosti: Face Pull' }).click(); await d.getByRole('button', { name: 'Posunúť vyššie' }).click(); await expect(page.getByRole('region').first()).toHaveAttribute('aria-label', 'Face Pull')
  await page.getByRole('button', { name: 'Možnosti: Face Pull' }).click(); await d.getByRole('button', { name: /Vymeniť/ }).click(); await d.getByRole('searchbox').fill('hammer curl'); await d.getByRole('button', { name: /Hammer Curl/ }).first().click(); await expect(page.getByRole('region', { name: 'Face Pull' })).toHaveCount(0)
  await page.getByRole('button', { name: 'Možnosti: Lat Pulldown' }).click(); await d.getByRole('button', { name: 'Odstrániť cvik' }).click(); await page.getByRole('dialog').getByRole('button', { name: 'Odstrániť', exact: true }).click(); await expect(page.getByRole('region', { name: 'Lat Pulldown' })).toHaveCount(0)
  await page.getByRole('button', { name: 'Možnosti tréningu' }).click(); await d.getByRole('button', { name: 'Zahodiť tréning' }).click(); await page.getByRole('dialog').getByRole('button', { name: 'Zahodiť', exact: true }).click(); await expect(page.getByRole('heading', { name: 'Tréning', exact: true })).toBeVisible()
})
test('vlastná šablóna, plán a vlastný cvik', async ({ page }) => {
  await page.goto('./#/plany/cviky'); await page.getByRole('button', { name: 'Vlastný cvik' }).click(); const d = page.getByRole('dialog'); await d.getByLabel('Názov').fill('Hasičský ťah'); await d.getByRole('button', { name: /^Biceps/ }).click(); await d.getByRole('button', { name: 'Uložiť cvik' }).click()
  await page.goto('./#/plany/sablony'); await page.getByRole('button', { name: 'Nová šablóna' }).click(); await page.getByLabel('Názov').fill('Ruky'); await page.getByRole('button', { name: 'Pridať cvik' }).click(); await d.getByRole('searchbox').fill('hasicsky'); await d.getByRole('button', { name: /Hasičský ťah/ }).click(); await expect(page.getByText('Hasičský ťah')).toBeVisible()
  await page.goto('./#/plany/tyzden'); await page.getByRole('button', { name: 'Pridať na nedeľa' }).click(); await d.getByLabel('Druh').selectOption('strength'); await d.getByLabel('Šablóna').selectOption({ label: 'Ruky' }); await d.getByRole('button', { name: 'Uložiť' }).click(); await expect(page.getByRole('button', { name: /^Ruky/ })).toBeVisible()
  await page.goto('./#/trening'); await expect(page.getByRole('heading', { name: 'Ruky' })).toBeVisible()
})
test('oprava starého tréningu zmení súčty a záloha sa dá obnoviť', async ({ page }) => {
  await startUpperA(page); await logSet(page, first, 1, '20', '10', '2'); await page.getByRole('button', { name: 'Dokončiť' }).click(); await page.getByRole('dialog').getByRole('button', { name: 'Dokončiť' }).click(); await expect(page.getByText('400 kg')).toBeVisible()
  await page.getByRole('button', { name: 'Upraviť' }).click(); await page.getByRole('button', { name: 'kg, séria 1', exact: true }).click(); await type(page, '30'); await pad(page).getByRole('button', { name: 'Uložiť' }).click(); await expect(page.getByText('600 kg')).toBeVisible()
  await page.goto('./#/nastavenia'); await page.evaluate(() => { Object.defineProperty(navigator, 'canShare', { value: undefined }) }); const [dl] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: /Uložiť zálohu/ }).click()]); const f = '/tmp/zaloha.json'; await dl.saveAs(f)
  await page.getByRole('button', { name: 'Vymazať všetky dáta' }).click(); await page.getByRole('dialog').getByRole('button', { name: 'Vymazať', exact: true }).click(); await expect(page.getByText('sú vymazané')).toBeVisible(); await page.goto('./#/statistiky'); await expect(page.getByText('Tu budú tvoje tréningy')).toBeVisible()
  await page.goto('./#/nastavenia'); await page.locator('input[type=file]').setInputFiles(f); await page.getByRole('dialog').getByRole('button', { name: 'Obnoviť' }).click(); await expect(page.getByText(/Obnovené/)).toBeVisible(); await page.goto('./#/statistiky/historia'); await expect(page.getByText('Upper Body A')).toBeVisible()
})
test('zápis iného športu a hmotnosti', async ({ page }) => {
  await page.goto('./#/trening'); await page.getByRole('group', { name: 'Zapísať iný šport' }).getByRole('button', { name: 'CrossFit' }).click(); await page.getByRole('dialog').getByRole('button', { name: 'Uložiť' }).click(); await page.goto('./#/'); await expect(page.getByText('Posledné tréningy')).toBeVisible()
  await page.getByRole('button', { name: /Telesná hmotnosť/ }).click(); await page.getByRole('dialog').getByLabel('Kilogramy').fill('78,4'); await page.getByRole('button', { name: 'Uložiť na dnes' }).click(); await expect(page.getByText('78,4 kg')).toBeVisible()
})
test('funguje bez internetu', async ({ page, context }) => {
  await page.goto('./'); await page.evaluate(() => navigator.serviceWorker.ready.then(() => true)); await context.setOffline(true); await page.reload(); await expect(page.getByRole('navigation')).toBeVisible(); await page.goto('./#/trening'); await page.reload(); await expect(page.getByText('Upper Body A').first()).toBeVisible(); await startUpperA(page); await logSet(page, first, 1, '20', '10', '2')
})
for (const w of [320, 390, 1280]) for (const theme of ['Tmavý', 'Svetlý']) test(`nič nepretečie: ${w} px, ${theme}`, async ({ page }) => {
  await page.setViewportSize({ width: w, height: 800 }); await page.goto('./#/nastavenia'); await page.getByRole('button', { name: theme }).click(); await startUpperA(page); await logSet(page, first, 1, '102,5', '10', '2')
  for (const r of ['aktivny', '', 'trening', 'plany', 'plany/sablony', 'plany/cviky', 'sablona/upper-a', 'cvik/incline-db-press', 'statistiky', 'statistiky/sila', 'statistiky/svaly', 'profil']) { await page.goto('./#/' + r); await page.waitForTimeout(150); expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), r).toBeLessThanOrEqual(0) }
})

const ALL = ['', 'trening', 'priprava/upper-a', 'plany/tyzden', 'plany/sablony', 'plany/cviky', 'plany/ciele', 'statistiky', 'statistiky/historia', 'statistiky/svaly', 'statistiky/sila', 'statistiky/viac', 'hasici', 'sutaze', 'nastavenia', 'sval/la', 'vyvazenost', 'cvik/lat-pulldown', 'regeneracia', 'garmin', 'telo', 'fotky', 'kalendar', 'obdobia', 'schody', 'plavanie', 'crossfit', 'coach', 'lab', 'ucenie', 'ucenie/rir', 'posilnovne', 'diagnostika', 'profil', 'test/novy']
for (const w of [320, 390, 1280]) test(`prázdna appka: každá obrazovka sa otvorí a nepretečie, ${w} px`, async ({ page }) => { await page.setViewportSize({ width: w, height: 800 }); for (const r of ALL) { await page.goto('./#/' + r); await expect(page.getByRole('heading', { level: 1 })).toBeVisible(); await page.waitForTimeout(60); expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), r).toBeLessThanOrEqual(0) } })
test('skrátený tréning, rozcvička podľa váhy, stroj a diktovanie', async ({ page }) => {
  await page.goto('./#/priprava/upper-a'); await page.getByRole('button', { name: '30', exact: true }).click(); await page.getByRole('button', { name: 'Začať skrátený' }).click(); const card = page.getByRole('region', { name: first }), d = page.getByRole('dialog'); await expect(page.getByRole('region', { name: 'Cable Crunch' })).toHaveCount(0); await expect(card).toBeVisible()
  await page.getByRole('button', { name: `Možnosti: ${first}` }).click(); await d.getByRole('button', { name: 'Nadiktovať sériu' }).click(); await page.getByLabel('Nadiktovaná séria').fill('24 kilogramov, desať opakovaní, RIR 2'); await d.getByRole('button', { name: 'Vyplniť ďalšiu sériu' }).click(); await expect(card.getByRole('button', { name: 'kg, séria 1', exact: true })).toHaveText('24'); await expect(card.getByRole('button', { name: 'Séria 1 hotová' })).toHaveAttribute('aria-pressed', 'false')
  await page.getByRole('button', { name: `Možnosti: ${first}` }).click(); await d.getByRole('button', { name: /Rozcvička podľa váhy/ }).click(); await expect(card.getByRole('button', { name: /rozcvičovacia/ })).toHaveCount(2); await card.getByRole('button', { name: 'Séria 1 hotová' }).click(); await expect(page.getByRole('timer')).toContainText('Ďalej: ')
  await page.getByRole('button', { name: `Možnosti: ${first}` }).click(); await d.getByRole('button', { name: /Stroj alebo vybavenie/ }).click(); await page.getByLabel('Nový názov').fill('Čierne jednoručky'); await d.getByRole('button', { name: 'Použiť' }).click(); await expect(card.getByText('Čierne jednoručky')).toBeVisible()
})
test('režim, cieľ, súťaž, AOS test a posilňovňa', async ({ page }) => {
  const d = page.getByRole('dialog'); await page.goto('./#/plany/ciele'); await page.getByRole('button', { name: /Režim Hybrid/ }).click(); await d.getByRole('button', { name: /^Deload/ }).click(); await d.getByRole('button', { name: 'Použiť' }).click(); await expect(page.getByRole('button', { name: /Režim Deload/ })).toBeVisible(); await page.goto('./#/priprava/upper-a'); await expect(page.getByText(/Režim Deload/)).toBeVisible(); await expect(page.getByText('2 × 6–10, RIR 3').first()).toBeVisible()
  await page.goto('./#/plany/ciele'); await page.getByRole('button', { name: 'Pridať disciplíny na AOS' }).click(); await page.getByRole('button', { name: /Beh na 12 minút/ }).click(); await page.getByLabel(/Hodnota/).fill('2400'); await page.getByRole('button', { name: 'Zapísať' }).click(); await expect(page.getByText('2400 m').first()).toBeVisible()
  await page.goto('./#/plany/ciele'); await page.getByRole('button', { name: 'Pridať: Ciele' }).click(); await d.getByLabel('Druh').selectOption('test'); await d.getByLabel(/^Test/).selectOption({ label: 'Beh na 12 minút' }); await d.getByLabel('Cieľová hodnota').fill('2800'); await d.getByRole('button', { name: 'Uložiť' }).click(); await expect(page.getByText('2400 m, cieľ 2800 m')).toBeVisible(); await page.goto('./#/sutaze'); await page.getByRole('button', { name: /Polus Tower Run/ }).click(); await d.getByLabel('Výsledok').fill('3:58'); await d.getByRole('button', { name: 'Uložiť' }).click()
  await page.goto('./#/posilnovne'); await page.getByRole('button', { name: 'Pridať posilňovňu' }).click(); await d.getByLabel('Názov').fill('Doma'); await d.getByRole('button', { name: 'Kladka' }).click(); await d.getByRole('button', { name: 'Uložiť' }).click(); await page.goto('./#/priprava/upper-a'); await expect(page.getByText('Doma nemá všetko')).toBeVisible(); await page.getByRole('button', { name: 'Pull-up', exact: true }).first().click(); await expect(page.locator('.list').getByText('Pull-up', { exact: true })).toBeVisible()
})
test('CrossFit so silovou časťou, schody a regenerácia', async ({ page }) => {
  const d = page.getByRole('dialog'); await page.goto('./#/trening'); await page.getByRole('group', { name: 'Zapísať iný šport' }).getByRole('button', { name: 'CrossFit' }).click(); await d.getByLabel('Názov').fill('Fran'); await d.getByRole('button', { name: 'For Time', exact: true }).click(); await d.getByLabel('Čas', { exact: true }).fill('5:10'); await d.getByRole('button', { name: 'RX', exact: true }).click(); await d.getByRole('button', { name: 'Uložiť' }).click(); await page.goto('./#/crossfit'); await page.getByRole('button', { name: /Fran/ }).click(); await expect(page.getByText('5:10, RX')).toBeVisible()
  await page.getByRole('button', { name: 'Upraviť' }).click(); await page.getByRole('button', { name: 'Pridať cvik' }).click(); await d.getByRole('searchbox').fill('bench press'); await d.getByRole('button', { name: /^Bench Press/ }).click(); const c = page.getByRole('region', { name: 'Bench Press' }); await c.getByRole('button', { name: 'kg, séria 1', exact: true }).click(); for (const k of ['6', '0', 'Ďalej', '8', 'Ďalej', '2']) await pad(page).getByRole('button', { name: k, exact: true }).click(); await page.goto('./#/sval/ch'); await expect(page.getByText('Bench Press')).toBeVisible()
  await page.goto('./#/trening'); await page.getByRole('group', { name: 'Zapísať iný šport' }).getByRole('button', { name: 'CrossFit' }).click(); await d.getByLabel('Šport').selectOption('stairs'); await d.getByLabel('Poschodia').fill('19'); await d.getByLabel('Čas výstupu').fill('4:41'); await d.getByRole('button', { name: 'Odev a ADP' }).click(); await expect(d.getByText('nikdy netrénuj sám')).toBeVisible(); await d.getByRole('button', { name: 'Uložiť' }).click(); await page.goto('./#/hasici'); await expect(page.getByText('4:41').first()).toBeVisible()
  await page.goto('./#/regeneracia'); await page.getByLabel('Spánok (h)').fill('5,5'); await page.getByLabel('Pokojový tep').click(); await page.getByRole('group', { name: 'Energia' }).getByRole('button', { name: '1' }).click(); await page.getByRole('group', { name: 'Únava svalov' }).getByRole('button', { name: '5' }).click(); await expect(page.getByRole('heading', { name: 'Uber' })).toBeVisible(); await page.getByLabel('Bolí ťa niečo?').fill('rameno'); await page.getByLabel('Pokojový tep').click(); await expect(page.getByRole('heading', { name: 'Najprv bolesť' })).toBeVisible()
})
test('import FIT, zdieľanie a vlastný pokus', async ({ page }) => {
  await page.goto('./#/garmin'); await page.locator('input[type=file]').setInputFiles({ name: 'activities.csv', mimeType: 'text/csv', buffer: Buffer.from('Activity Type,Date,Title,Distance,Calories,Time,Avg HR,Max HR\nLap Swimming,2026-12-18 18:00:00,Bazén,"1,000",300,00:25:10,130,150\n') }); const d = page.getByRole('dialog'); await expect(d.getByText('1 nová aktivita')).toBeVisible(); await d.getByRole('button', { name: /Pridať 1/ }).click(); await expect(page.getByRole('button', { name: /Bazén/ })).toBeVisible(); await page.locator('input[type=file]').setInputFiles({ name: 'activities.csv', mimeType: 'text/csv', buffer: Buffer.from('Activity Type,Date,Title,Distance,Calories,Time,Avg HR,Max HR\nLap Swimming,2026-12-18 18:00:00,Bazén,"1,000",300,00:25:10,130,150\n') }); await expect(d.getByRole('button', { name: 'Nič nové' })).toBeDisabled()
})

test('nová verzia vymení starú pamäť a dáta ostanú', async ({ page, context }) => {
  await page.goto('./#/telo'); await page.getByRole('button', { name: '+20' }).click(); await expect(page.getByText('20', { exact: true })).toBeVisible(); await page.evaluate(async () => { await navigator.serviceWorker.ready; await (await navigator.serviceWorker.getRegistration())!.unregister(); await caches.open('training-stara'); await caches.open('cudzia') }); const p = await context.newPage(); await page.close(); await p.goto('./#/telo')
  await expect.poll(() => p.evaluate(async () => (await caches.keys()).sort())).toEqual(['cudzia', expect.stringMatching(/^training-[0-9a-f]{10}$/)]); await expect(p.getByText('20', { exact: true })).toBeVisible()
})

test('fotka tabule vyplní WOD a zostane pri tréningu', async ({ page }) => {
  const d = page.getByRole('dialog'), png = Buffer.from(await page.evaluate(() => { const c = document.createElement('canvas'); c.width = 60; c.height = 40; c.getContext('2d')!.fillRect(0, 0, 60, 40); return c.toDataURL('image/png').split(',')[1] }), 'base64')
  await page.goto('./#/trening'); await page.getByRole('button', { name: 'WOD z fotky tabule' }).click(); await d.locator('input[type=file]').last().setInputFiles({ name: 'tabula.png', mimeType: 'image/png', buffer: png }); await d.getByLabel('Čo bolo na tabuli').fill('AMRAP 12\n10 T2B\n15 KBS 24kg'); await d.getByRole('button', { name: 'Vyplniť z textu' }).click(); await expect(d.getByRole('button', { name: 'AMRAP', exact: true })).toHaveAttribute('aria-pressed', 'true'); await d.getByRole('button', { name: 'Uložiť' }).click(); await expect(d).toHaveCount(0)
  await page.goto('./#/statistiky/historia'); await page.locator('.li').first().click(); await expect(page.getByText('AMRAP').first()).toBeVisible(); await expect(page.locator('img').first()).toBeVisible()
  await page.goto('./#/fotky'); await expect(page.locator('img')).toHaveCount(0)
})
test('súťaže 2027 sú len bratislavské výbehy', async ({ page }) => {
  await page.goto('./#/sutaze'); for (const n of ['Aupark Tower Run', 'Lakeside Park Run', 'Polus Tower Run', 'Horský Park Sprint', 'UFO Vertical Sprint', 'Nivy Tower Run']) await expect(page.getByText(n).first()).toBeVisible()
  await expect(page.getByText(/Humenné|Žilina|Levoča/)).toHaveCount(0); await expect(page.getByText('SLŽH', { exact: true }).first()).toBeVisible()
})
