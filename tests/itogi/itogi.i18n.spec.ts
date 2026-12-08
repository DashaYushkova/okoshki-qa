import { test, expect } from '../../src/fixtures/test';
import { BASE_URL, ITOGI_URL } from '../../src/config/env';
import { axeViolations } from '../../src/utils/a11y';
import { at } from '../../src/utils/dates';
import { readStorage, seedStorage, storageKeys } from '../../src/utils/storage';
import { doorStates, openItogi, SPOILER_SAFE } from './helpers';

/**
 * «Итоги года» in two languages (since 7 Dec 2026). Spoiler-safe like the rest of the suite: only the page
 * title, attributes, counters and classes are read — never the text of a window.
 */
test.use({ ...SPOILER_SAFE, reducedMotion: 'reduce' });

const origin = new URL(ITOGI_URL).origin;
const ANSWER = '#sheet textarea[data-i], #sheet input[type=text][data-i]';

test.describe('Итоги года · two languages @i18n', () => {
  test('opens in Russian by default, with Она / Он and RU pressed', async ({ page }) => {
    const it = await openItogi(page, at(2026, 11, 20));
    expect(await it.htmlLang()).toBe('ru');
    await expect(page).toHaveTitle('Итоги 2026');
    await expect(it.langButton('ru')).toHaveAttribute('aria-pressed', 'true');
    await expect(it.langButton('en')).toHaveAttribute('aria-pressed', 'false');
    await expect(it.who).toBeVisible();
    await expect(it.langSwitch).toHaveAttribute('aria-label', 'Язык');
    await expect(it.home).toHaveAttribute('href', '../');
  });

  test('?lang=en opens the English calendar without the she/he switch', async ({ page }) => {
    const it = await openItogi(page, at(2026, 11, 20), { lang: 'en' });
    expect(await it.htmlLang()).toBe('en');
    await expect(page).toHaveTitle('Year in Review 2026');
    await expect(it.h1).toHaveText('Year in Review 2026');
    await expect(it.langButton('en')).toHaveAttribute('aria-pressed', 'true');
    await expect(it.who).toBeHidden();
    await expect(it.langSwitch).toHaveAttribute('aria-label', 'Language');
    await expect(it.doors).toHaveCount(31);
  });

  test('«All calendars» leads to the English hub, «Все календари» to the Russian one', async ({ page }) => {
    const it = await openItogi(page, at(2026, 11, 20), { lang: 'en' });
    await expect(it.home).toHaveAttribute('href', '../?lang=en');
    expect(await it.home.evaluate((a) => (a as HTMLAnchorElement).href)).toBe(`${origin}/?lang=en`);
    await it.langButton('ru').click();
    await expect(it.home).toHaveAttribute('href', '../');
  });

  test('the switch translates the page in place and is stored in the shared god-lang', async ({ page }) => {
    const it = await openItogi(page, at(2026, 11, 20));
    await it.langButton('en').click();
    expect(await it.htmlLang()).toBe('en');
    await expect(page).toHaveTitle('Year in Review 2026');
    await expect(it.who).toBeHidden();
    expect(await readStorage(page, 'god-lang')).toBe('en');
    await it.reload();
    expect(await it.htmlLang()).toBe('en');
    await it.langButton('ru').click();
    expect(await readStorage(page, 'god-lang')).toBe('ru');
    await expect(it.who).toBeVisible();
  });

  test('a language picked elsewhere on the site is used here', async ({ page }) => {
    test.skip(origin !== new URL(BASE_URL).origin, 'only on okoshki.space, where the calendars share storage');
    await seedStorage(page, { 'god-lang': 'en' });
    const it = await openItogi(page, at(2026, 11, 20));
    expect(await it.htmlLang()).toBe('en');
  });

  test('a language picked here is used by the hub', async ({ page }) => {
    test.skip(origin !== new URL(BASE_URL).origin, 'only on okoshki.space, where the calendars share storage');
    const it = await openItogi(page, at(2026, 11, 20));
    await it.langButton('en').click();
    await page.goto(`${BASE_URL}/`);
    expect(await page.evaluate(() => document.documentElement.lang)).toBe('en');
  });

  // Since 8 Dec 2026 (d1de043) RU / EN comes first, so it stays in place when Она / Он hides in English
  test('in the header RU / EN comes first and Она / Он right after it, both on the left', async ({ page }) => {
    const it = await openItogi(page, at(2026, 11, 20));
    const w = (await it.who.boundingBox())!;
    const l = (await it.langSwitch.boundingBox())!;
    expect(l.x + l.width).toBeLessThanOrEqual(w.x);
    expect(w.x - (l.x + l.width), 'the two switches sit next to each other').toBeLessThanOrEqual(24);
    expect(Math.abs(w.y - l.y), 'in one row').toBeLessThanOrEqual(4);
    expect(l.x).toBeLessThan(page.viewportSize()!.width / 2);
    expect(await it.langSwitch.evaluate((a, b) => !!(a.compareDocumentPosition(b!) & Node.DOCUMENT_POSITION_FOLLOWING), await it.who.elementHandle())).toBe(true);
  });

  test('Tab goes through RU, EN, then Она, Он', async ({ page }) => {
    const it = await openItogi(page, at(2026, 11, 20));
    await it.langButton('ru').focus();
    const order: string[] = [];
    for (let i = 0; i < 3; i++) {
      await page.keyboard.press('Tab');
      order.push(await page.evaluate(() => { const b = document.activeElement as HTMLElement; return b.dataset.g ?? b.dataset.l ?? b.id ?? b.tagName; }));
    }
    expect(order).toEqual(['en', 'f', 'm']);
  });

  test('in English RU / EN stays where it was, Она / Он is hidden', async ({ page }) => {
    const it = await openItogi(page, at(2026, 11, 20));
    const x = (await it.langSwitch.boundingBox())!.x;
    await it.langButton('en').click();
    await expect(it.who).toBeHidden();
    expect(Math.abs((await it.langSwitch.boundingBox())!.x - x)).toBeLessThanOrEqual(2);
  });

  test('windows open on the same days in both languages', async ({ page }) => {
    const it = await openItogi(page, at(2026, 12, 7));
    const ru = await doorStates(page);
    await it.langButton('en').click();
    expect(await doorStates(page)).toBe(ru);
  });

  test('an answer written in Russian is there in English: answers do not depend on the language', async ({ page }) => {
    const it = await openItogi(page, at(2026, 12, 1));
    await it.openDoor(1);
    await page.locator(ANSWER).first().fill('мой ответ');
    await page.keyboard.press('Escape');
    const keys = await storageKeys(page);
    await it.langButton('en').click();
    await expect(it.answered).toHaveText('1');
    await it.openDoor(1);
    await expect(page.locator(ANSWER).first()).toHaveValue('мой ответ');
    await page.keyboard.press('Escape');
    expect((await storageKeys(page)).filter((k) => k.startsWith('itogi-'))).toEqual(keys.filter((k) => k.startsWith('itogi-')));
  });

  test('an answer written in English is kept when switching back to Russian', async ({ page }) => {
    const it = await openItogi(page, at(2026, 12, 1), { lang: 'en' });
    await it.openDoor(1);
    await page.locator(ANSWER).first().fill('my answer');
    await page.keyboard.press('Escape');
    await it.langButton('ru').click();
    await it.openDoor(1);
    await expect(page.locator(ANSWER).first()).toHaveValue('my answer');
  });

  test('English: no serious WCAG violations (locked view)', async ({ page }, testInfo) => {
    await openItogi(page, at(2026, 11, 20), { lang: 'en' });
    expect(await axeViolations(page, testInfo, { known: 'itogi', attach: false })).toEqual([]);
  });

  test('a language picked on a ?lang=en page survives a reload: the address follows the switch (fixed 8 Dec 2026)', async ({ page }) => {
    const it = await openItogi(page, at(2026, 11, 20), { lang: 'en' });
    await it.langButton('ru').click();
    await expect(page).toHaveURL(/[?&]lang=ru\b/);
    await it.reload();
    expect(await it.htmlLang()).toBe('ru');
  });

  test('switching the language adds no ?lang to an address that had none', async ({ page }) => {
    const it = await openItogi(page, at(2026, 11, 20));
    await it.langButton('en').click();
    expect(await it.htmlLang()).toBe('en');
    expect(new URL(page.url()).searchParams.has('lang')).toBe(false);
  });
});
