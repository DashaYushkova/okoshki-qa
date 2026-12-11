import { test, expect } from '../../src/fixtures/test';
import { BASE_URL, ITOGI_URL } from '../../src/config/env';
import { ROUTES } from '../../src/data/routes';
import { at } from '../../src/utils/dates';
import { doorStates, openItogi, sheetScrollbars, SPOILER_SAFE } from './helpers';

/**
 * The «Итоги» stand, /test/itogi/ (site 38ce5eb): the real calendar with the real questions and real time,
 * answers kept apart under test: keys. Same spoiler rules as /itogi/: traces, screenshots and video off,
 * only window 1 is opened, state is read from classes, counters and key names, never from text.
 */
test.use({ ...SPOILER_SAFE, reducedMotion: 'reduce' });
const ANSWER = '#sheet textarea[data-i], #sheet input[type=text][data-i]';
const DAY = at(2026, 12, 8);
const openStandItogi = (page: import('@playwright/test').Page, o: { lang?: 'ru' | 'en' } = {}) => openItogi(page, DAY, { ...o, path: ROUTES.standItogi });
const keyNames = (page: import('@playwright/test').Page) => page.evaluate(() => Object.keys(window.localStorage).sort());

async function answerWindow1(page: import('@playwright/test').Page, it: Awaited<ReturnType<typeof openItogi>>) {
  await it.openDoor(1);
  await page.locator(ANSWER).first().fill('ответ стенда');
  await page.keyboard.press('Escape');
  await expect(page.locator('#veil.on')).toHaveCount(0);
}

test.describe('Итоги · stand /test/itogi/ @e2e', () => {
  test('a marked test copy: title, noindex, the corner badge, 31 windows @smoke', async ({ page }) => {
    const it = await openStandItogi(page);
    await expect(page).toHaveTitle(/ · тест$/);
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', /noindex/);
    await expect(page.getByText('Тестовый стенд', { exact: true })).toBeVisible();
    await expect(it.doors).toHaveCount(31);
    expect(await doorStates(page)).toMatch(/^[AOT]{8}L{23}$/); // 8 December: windows 1–8 can be opened
  });

  test('in English the badge says «Test stand»', async ({ page }) => {
    await openStandItogi(page, { lang: 'en' });
    expect(await page.evaluate(() => document.documentElement.lang)).toBe('en');
    await expect(page.getByText('Test stand', { exact: true })).toBeVisible();
  });

  test('its answers live under test: keys and never reach the real calendar', async ({ page }) => {
    const it = await openStandItogi(page);
    await answerWindow1(page, it);
    await expect(it.answered).toHaveText('1');
    const keys = await keyNames(page);
    expect(keys.filter((k) => k.includes('itogi-2026'))).toEqual(['test:itogi-2026']);
    const real = await openItogi(page, DAY);
    await expect(real.answered).toHaveText('0');
    expect((await doorStates(page))[0]).not.toBe('D');
  });

  test('the real calendar’s answers do not show on the stand', async ({ page }) => {
    const real = await openItogi(page, DAY);
    await answerWindow1(page, real);
    await expect(real.answered).toHaveText('1');
    const it = await openStandItogi(page);
    await expect(it.answered).toHaveText('0');
    expect((await doorStates(page))[0]).not.toBe('D');
  });

  test('«Все календари» leads to the stands’ hub /test/', async ({ page }) => {
    const it = await openStandItogi(page);
    expect(await it.home.evaluate((a) => new URL((a as HTMLAnchorElement).href).pathname)).toBe('/test/');
  });

  test('its own offline copy test-itogi-…, next to the real one @pwa', async ({ page, browserName }) => {
    test.skip(browserName !== 'chromium', 'service worker checks run in Chromium');
    test.skip(new URL(ITOGI_URL).origin !== new URL(BASE_URL).origin, 'only when «Итоги» shares the origin with the stand');
    await openItogi(page, DAY);
    await page.evaluate(() => navigator.serviceWorker.ready);
    const names = () => page.evaluate(async () => (await caches.keys()).filter((k) => /itogi-v\d+$/.test(k)).map((k) => k.replace(/\d+$/, 'N')).sort());
    await expect.poll(names).toEqual(['itogi-vN']);
    await openStandItogi(page);
    await page.evaluate(() => navigator.serviceWorker.ready);
    await expect.poll(names).toEqual(['itogi-vN', 'test-itogi-vN']);
  });

  // site c376e81 (production since 75e1982, see itogi.window.spec.ts): soft light scrollbars in the window on a computer with a mouse; phones keep their own.
  // Read from computed styles and style rules only, never from the window's text.
  test('the open window has soft light scrollbars with a mouse, and keeps the system ones on touch', async ({ page }, testInfo) => {
    const it = await openStandItogi(page);
    await it.openDoor(1);
    await expect(page.locator('#veil.on')).toHaveCount(1);
    const { fine, schemes, thumb } = await sheetScrollbars(page);
    expect(schemes.length).toBeGreaterThan(0);
    if (fine) expect(new Set(schemes), testInfo.project.name).toEqual(new Set(['light']));
    else expect(schemes, testInfo.project.name).not.toContain('light');
    expect(thumb).toEqual(['8px']);
  });

  // site dfe4269 (stand only, Dasha 10 Dec 2026, 20:58): the past December stays open until 10 January, not all January
  test('the past December is open until 10 January 23:59, and from the 11th the next year waits for its December', async ({ page }) => {
    const it = await openItogi(page, at(2027, 1, 10, 23, 59), { path: ROUTES.standItogi });
    await expect(it.h1).toHaveText(/Итоги 2026/);
    expect(await doorStates(page)).toBe('A'.repeat(31));
    await page.clock.setSystemTime(at(2027, 1, 11, 0, 1));
    await page.reload();
    await expect(it.h1).toHaveText(/Итоги 2027/);
    expect(await doorStates(page)).toBe('L'.repeat(31));
  });


  // site 1c4509d (Dasha 10 Dec 2026, 23:38–23:40): a line under the book's text says the calendar is open until 10 January;
  // it shows only 1–10 January, while the page still shows the past December. Checked by visibility, not by its words.
  for (const [when, d, shown] of [
    ['10 December', at(2026, 12, 10, 23, 0), false], ['1 January', at(2027, 1, 1, 12, 0), true], ['5 January', at(2027, 1, 5, 12, 0), true],
    ['10 January, 23:59', at(2027, 1, 10, 23, 59), true], ['11 January, 00:01', at(2027, 1, 11, 0, 1), false], ['3 February', at(2027, 2, 3, 12, 0), false],
  ] as const)
    test(`the «open until 10 January» line is ${shown ? 'shown' : 'hidden'} on ${when}`, async ({ page }) => {
      await openItogi(page, d, { path: ROUTES.standItogi });
      const jan = page.locator('p#jan.jan[data-i=janP]');
      await expect(jan).toHaveCount(1);
      if (shown) await expect(jan).toBeVisible(); else await expect(jan).toBeHidden();
    });

  for (const lang of ['ru', 'en'] as const)
    test(`${lang.toUpperCase()}: with the January line shown nothing sticks out, 320–1920 px`, async ({ page }) => {
      await openItogi(page, at(2027, 1, 5, 12, 0), { lang, path: ROUTES.standItogi });
      await expect(page.locator('#jan')).toBeVisible();
      for (const w of [320, 390, 768, 1280, 1920]) {
        await page.setViewportSize({ width: w, height: 900 });
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), `${w}px`).toBe(true);
      }
    });

  // site 1c4509d: the «Сюрприз» card before 31 December (a teaser, not a question)
  for (const [lang, line] of [['ru', '31 декабря здесь появится что-то ещё.'], ['en', 'On December 31, something else will appear here.']] as const)
    test(`${lang.toUpperCase()}: the surprise card before 31 December says «${line}»`, async ({ page }) => {
      await openItogi(page, at(2026, 12, 8), { lang, path: ROUTES.standItogi });
      await expect(page.locator('#lTxt')).toHaveText(line);
    });

});
