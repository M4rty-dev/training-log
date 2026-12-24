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
const startUpperA = async (p: Page) => { await p.goto('./#/trening'); await p.locator('section', { hasText: 'Upper Body A' }).getByRole('button', { name: 'Začať' }).click(); await expect(p.getByRole('timer')).toHaveCount(0) }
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
  await page.goto('./#/statistiky'); await expect(page.getByText('Upper Body A')).toBeVisible()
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
  await page.goto('./#/profil'); await page.evaluate(() => { Object.defineProperty(navigator, 'canShare', { value: undefined }) }); const [dl] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: /Uložiť zálohu/ }).click()]); const f = '/tmp/zaloha.json'; await dl.saveAs(f)
  await page.getByRole('button', { name: 'Vymazať všetky dáta' }).click(); await page.getByRole('dialog').getByRole('button', { name: 'Vymazať', exact: true }).click(); await expect(page.getByText('sú vymazané')).toBeVisible(); await page.goto('./#/statistiky'); await expect(page.getByText('Tu budú tvoje tréningy')).toBeVisible()
  await page.goto('./#/profil'); await page.locator('input[type=file]').setInputFiles(f); await page.getByRole('dialog').getByRole('button', { name: 'Obnoviť' }).click(); await expect(page.getByText(/Obnovené/)).toBeVisible(); await page.goto('./#/statistiky'); await expect(page.getByText('Upper Body A')).toBeVisible()
})
test('zápis iného športu a hmotnosti', async ({ page }) => {
  await page.goto('./#/trening'); await page.getByRole('button', { name: /Zapísať iný šport/ }).click(); await page.getByRole('dialog').getByRole('button', { name: 'Uložiť' }).click(); await page.goto('./#/'); await expect(page.getByText('Posledné tréningy')).toBeVisible()
  await page.getByRole('button', { name: /Telesná hmotnosť/ }).click(); await page.getByRole('dialog').getByLabel('Kilogramy').fill('78,4'); await page.getByRole('button', { name: 'Uložiť na dnes' }).click(); await expect(page.getByText('78,4 kg')).toBeVisible()
})
test('funguje bez internetu', async ({ page, context }) => {
  await page.goto('./'); await page.evaluate(() => navigator.serviceWorker.ready.then(() => true)); await page.reload(); await page.waitForTimeout(500); await context.setOffline(true); await page.reload(); await expect(page.getByRole('navigation')).toBeVisible(); await page.goto('./#/trening'); await page.reload(); await expect(page.getByText('Upper Body A').first()).toBeVisible(); await startUpperA(page); await logSet(page, first, 1, '20', '10', '2')
})
for (const w of [320, 390, 1280]) for (const theme of ['Tmavý', 'Svetlý']) test(`nič nepretečie: ${w} px, ${theme}`, async ({ page }) => {
  await page.setViewportSize({ width: w, height: 800 }); await page.goto('./#/profil'); await page.getByRole('button', { name: theme }).click(); await startUpperA(page); await logSet(page, first, 1, '102,5', '10', '2')
  for (const r of ['aktivny', '', 'trening', 'plany', 'plany/sablony', 'plany/cviky', 'sablona/upper-a', 'cvik/incline-db-press', 'statistiky', 'profil']) { await page.goto('./#/' + r); await page.waitForTimeout(150); expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), r).toBeLessThanOrEqual(0) }
})
