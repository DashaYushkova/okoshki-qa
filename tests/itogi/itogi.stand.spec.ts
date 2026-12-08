import { test, expect } from '../../src/fixtures/test';
import { BASE_URL, ITOGI_URL } from '../../src/config/env';
import { ROUTES } from '../../src/data/routes';
import { at } from '../../src/utils/dates';
import { doorStates, openItogi, SPOILER_SAFE } from './helpers';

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

  // site c376e81 (stand only): soft light scrollbars in the window on a computer with a mouse; phones keep their own.
  // Read from computed styles and style rules only, never from the window's text.
  test('the open window has soft light scrollbars with a mouse, and keeps the system ones on touch', async ({ page }, testInfo) => {
    const it = await openStandItogi(page);
    await it.openDoor(1);
    await expect(page.locator('#veil.on')).toHaveCount(1);
    const fine = await page.evaluate(() => matchMedia('(hover:hover) and (pointer:fine)').matches);
    // the window itself, and its text fields when window 1 has any
    const schemes = await page.evaluate(() => Array.from(document.querySelectorAll('.sheet, .sheet textarea')).map((e) => getComputedStyle(e).colorScheme));
    expect(schemes.length).toBeGreaterThan(0);
    if (fine) expect(new Set(schemes), testInfo.project.name).toEqual(new Set(['light']));
    else expect(schemes, testInfo.project.name).not.toContain('light');
    const thumb = await page.evaluate(() => {
      const out: string[] = [];
      const walk = (rules: CSSRuleList) => {
        for (const r of Array.from(rules)) {
          if (r instanceof CSSStyleRule) { if (r.selectorText.includes('.sheet::-webkit-scrollbar-thumb') && !r.selectorText.includes(':hover')) out.push(r.style.borderRadius); }
          else if ('cssRules' in r) walk((r as CSSGroupingRule).cssRules);
        }
      };
      for (const sh of Array.from(document.styleSheets)) { try { walk(sh.cssRules); } catch { /* cross-origin sheet */ } }
      return out;
    });
    expect(thumb).toEqual(['8px']);
  });
});
