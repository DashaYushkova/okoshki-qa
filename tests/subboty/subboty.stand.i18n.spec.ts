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
    await expect(s.app.getByRole('button', { name: /09\.01 OS 002 ON TIME/ })).toBeVisible();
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
});
