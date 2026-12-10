import { test, expect } from '../../src/fixtures/test';
import { readStorage } from '../../src/utils/storage';
import { flyAndLand, openStand, openStarted, T } from './helpers';

const CYRILLIC = /[А-Яа-яЁё]/;

test.describe('Офлайн-субботы · languages and address @i18n', () => {
  test.use({ reducedMotion: 'reduce' });

  test('?lang=en opens the English calendar', async ({ page }) => {
    const s = await openStand(page, T.newYearsEve, { lang: 'en' });
    expect(await s.htmlLang()).toBe('en');
    await expect(s.h1).toHaveText('Offline Saturdays');
    await expect(s.app.getByRole('heading', { level: 2 })).toHaveText('52 offline flights');
    await expect(s.button('Get your boarding pass')).toBeVisible();
  });

  test('the switch translates tabs, pass and statuses', async ({ page }) => {
    const s = await openStarted(page, T.firstSaturday);
    await s.langButton('en').click();
    await expect(s.app.getByRole('tab')).toHaveText(['Flight', 'Baggage', 'Board']);
    await expect(s.button('Take-off')).toBeVisible();
    await s.tab('Board').click();
    await expect(s.app).toContainText('Departures 2027');
    await expect(s.app.getByRole('button', { name: /09\.01 Flight 02 ON TIME/i })).toBeVisible();
  });

  test('the language is remembered by this calendar', async ({ page }) => {
    const s = await openStand(page, T.newYearsEve);
    await s.langButton('en').click();
    expect(await readStorage(page, 'subboty-lang', { stand: true })).toBe('en');
    await s.reload();
    expect(await s.htmlLang()).toBe('en');
  });

  test('no Russian is left on the English pages', async ({ page }) => {
    const s = await openStarted(page, T.firstSaturday, { lang: 'en' });
    const check = async () => expect((await s.app.innerText()).split('\n').filter((l) => CYRILLIC.test(l))).toEqual([]);
    await check();
    await s.tab('Baggage').click();
    await check();
    await s.tab('Board').click();
    await check();
  });

  test('the she/he switch exists only in Russian', async ({ page }) => {
    const s = await openStand(page, T.newYearsEve);
    await expect(s.app.getByRole('group', { name: 'Обращение' })).toBeVisible();
    await s.langButton('en').click();
    await expect(s.app.getByRole('group', { name: 'Обращение' })).toHaveCount(0);
  });

  // Since 8 Dec 2026 (fe6f241) every calendar puts RU / EN first and Она / Он after it; here both sit on the right
  // of the top row, next to «Все календари».
  // site 69346f7 (Dasha 10 Dec 2026, Saturdays only): «Она / Он» first, then «RU / EN», both on the right
  test('in the header Она / Он comes first and RU / EN after it, both on the right', async ({ page }) => {
    const s = await openStand(page, T.newYearsEve);
    const gl = s.app.getByRole('group', { name: 'Обращение' }), ll = s.app.getByRole('group', { name: /Язык|Language/ });
    const g = (await gl.boundingBox())!, l = (await ll.boundingBox())!;
    expect(g.x + g.width).toBeLessThanOrEqual(l.x + 1);
    expect(l.x - (g.x + g.width), 'the two switches sit next to each other').toBeLessThanOrEqual(24);
    const bar = (await s.app.locator('.top .bar').boundingBox())!;
    expect(Math.abs(l.x + l.width - (bar.x + bar.width))).toBeLessThanOrEqual(2);
    expect(await gl.evaluate((a, b) => !!(a.compareDocumentPosition(b!) & Node.DOCUMENT_POSITION_FOLLOWING), await ll.elementHandle())).toBe(true);
  });

  test('in English RU / EN is alone at the right end of the top row', async ({ page }) => {
    const s = await openStand(page, T.newYearsEve);
    await s.langButton('en').click();
    await expect(s.app.getByRole('group', { name: 'Обращение' })).toHaveCount(0);
    const bar = (await s.app.locator('.top .bar').boundingBox())!;
    const l = (await s.app.getByRole('group', { name: /Язык|Language/ }).boundingBox())!;
    expect(Math.abs(l.x + l.width - (bar.x + bar.width))).toBeLessThanOrEqual(2);
  });

  test('«Он» is remembered', async ({ page }) => {
    const s = await openStand(page, T.newYearsEve);
    await s.gender('m').click();
    await expect(s.gender('m')).toHaveAttribute('aria-pressed', 'true');
    expect(await readStorage(page, 'subboty-g', { stand: true })).toBe('m');
  });

  test('switching language mid-logbook keeps the typed answer', async ({ page }) => {
    const s = await openStarted(page, T.firstSaturday);
    await flyAndLand(s);
    await s.app.locator('#ta').fill('мой момент');
    await s.langButton('en').click();
    await expect(s.app.locator('.lbl')).toHaveText('Logbook · Moment');
    await expect(s.app.locator('#ta')).toHaveValue('мой момент');
  });

  test('/subboty/en/ redirects to the English calendar', async ({ page }) => {
    await page.goto('/subboty/en/');
    await page.waitForURL(/\/subboty\/\?lang=en$/);
    expect(await page.locator('html').getAttribute('lang')).toBe('en');
  });

  test('a language picked on a ?lang=en page survives a reload: the address follows the switch (fixed 8 Dec 2026)', async ({ page }) => {
    const s = await openStand(page, T.newYearsEve, { lang: 'en' });
    await s.langButton('ru').click();
    await expect(page).toHaveURL(/[?&]lang=ru\b/);
    await s.reload();
    await s.closeGuide();
    expect(await s.htmlLang()).toBe('ru');
  });

  test('switching the language adds no ?lang to an address that had none', async ({ page }) => {
    const s = await openStand(page, T.newYearsEve);
    await s.langButton('en').click();
    expect(await s.htmlLang()).toBe('en');
    expect(new URL(page.url()).searchParams.has('lang')).toBe(false);
  });
});
