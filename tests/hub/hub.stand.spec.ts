import { test, expect } from '../../src/fixtures/test';
import { BASE_URL } from '../../src/config/env';
import { ROUTES } from '../../src/data/routes';
import { HubPage } from '../../src/pages/HubPage';
import { hangingWords } from '../../src/utils/layout';
import { seedStorage } from '../../src/utils/storage';

/**
 * The stands' own hub, /test/ (site 38ce5eb): the hub's code and texts, its cards leading to the stands next
 * to it, a strip linking every stand, counters read from the stands' data only. It never loads /test/itogi/:
 * that stand holds the real «Итоги» questions and is checked by the spoiler-safe «Итоги» suite.
 */
const NOW = new Date('2026-12-08T12:00:00+04:00'); // the stands' clock reads this as 2 January 2027
const abs = (p: string) => `${BASE_URL}${p}`;

async function openStandHub(page: import('@playwright/test').Page, lang?: 'ru' | 'en') {
  await page.clock.install({ time: NOW });
  const hub = new HubPage(page, ROUTES.standHub);
  await hub.open({ lang });
  return hub;
}
const hrefs = (page: import('@playwright/test').Page, sel: string) =>
  page.$$eval(sel, (as) => as.map((a) => (a as HTMLAnchorElement).href));

test.describe('Stands hub /test/ @e2e', () => {
  test('it is the hub, marked as a test page and kept out of search @smoke', async ({ page }) => {
    const hub = await openStandHub(page);
    await expect(page).toHaveTitle('Okoshki · Календари для рефлексии · тест');
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', /noindex/);
    await expect(hub.cards).toHaveCount(3);
    await expect(hub.h1).toBeVisible();
  });

  test('no «Поделиться» on the hub: sharing lives in the calendars (site 69346f7)', async ({ page }) => {
    await openStandHub(page);
    await expect(page.locator('[data-sh], a[href*="t.me/share"], #shTg, #shIg, #shMore')).toHaveCount(0);
  });

  test('in English too', async ({ page }) => {
    await openStandHub(page, 'en');
    await expect(page).toHaveTitle('Okoshki · Calendars for reflection · test');
    expect(await page.evaluate(() => document.documentElement.lang)).toBe('en');
  });

  test('the calendar cards lead to the stands next to it, in the page’s language', async ({ page }) => {
    const hub = await openStandHub(page);
    expect(await hrefs(page, 'section.live a.cal')).toEqual([abs('/test/itogi/'), abs('/test/god-s-soboy/?lang=ru'), abs('/test/slovo-dnya/?lang=ru')]);
    await hub.langButton('en').click();
    await expect.poll(() => hrefs(page, 'section.live a.cal')).toEqual([abs('/test/itogi/?lang=en'), abs('/test/god-s-soboy/?lang=en'), abs('/test/slovo-dnya/?lang=en')]);
  });

  test('a card opens its stand', async ({ page }) => {
    const hub = await openStandHub(page);
    await hub.god.click();
    await expect(page).toHaveURL(/\/test\/god-s-soboy\/\?lang=ru$/);
    await expect(page.locator('#gStand')).toBeVisible();
  });

  test('a strip at the bottom links every stand, Offline Saturdays included', async ({ page }) => {
    await openStandHub(page);
    const strip = page.getByRole('navigation', { name: 'Тестовые стенды' });
    await expect(strip).toBeVisible();
    await expect(strip.locator('b')).toHaveText('Тестовый стенд');
    await expect(strip.getByRole('link')).toHaveText(['Год с собой', 'Слово дня', 'Офлайн-субботы', 'Одна привычка', 'Итоги года']);
    expect(await hrefs(page, '#tStand a')).toEqual(['/test/god-s-soboy/', '/test/slovo-dnya/', '/test/subboty/', '/test/odna-privychka/', '/test/itogi/'].map((p) => abs(`${p}?lang=ru`)));
    const box = (await strip.boundingBox())!;
    expect(Math.round(box.y + box.height)).toBe(page.viewportSize()!.height);
    const padding = await page.evaluate(() => parseFloat(getComputedStyle(document.body).paddingBottom));
    expect(padding).toBeGreaterThanOrEqual(Math.floor(box.height));
  });

  test('the strip in English', async ({ page }) => {
    await openStandHub(page, 'en');
    const strip = page.getByRole('navigation', { name: 'Test stands' });
    await expect(strip.locator('b')).toHaveText('Test stand');
    await expect(strip.getByRole('link')).toHaveText(['A Year With Yourself', 'Word of the Day', 'Offline Saturdays', 'One Habit', 'Year in Review']);
  });

  test('the English strip keeps the language when it leads to a stand (fixed 8 Dec 2026, Б-16)', async ({ page }) => {
    await openStandHub(page, 'en');
    for (const h of await hrefs(page, '#tStand a')) expect(new URL(h).searchParams.get('lang'), h).toBe('en');
  });

  test('switching RU / EN changes the strip at once', async ({ page }) => {
    const hub = await openStandHub(page);
    await hub.langButton('en').click();
    const strip = page.getByRole('navigation', { name: 'Test stands' });
    await expect(strip.getByRole('link')).toHaveText(['A Year With Yourself', 'Word of the Day', 'Offline Saturdays', 'One Habit', 'Year in Review']);
    await expect.poll(async () => (await hrefs(page, '#tStand a')).map((h) => new URL(h).searchParams.get('lang'))).toEqual(['en', 'en', 'en', 'en', 'en']);
    await hub.langButton('ru').click();
    await expect.poll(async () => (await hrefs(page, '#tStand a')).map((h) => new URL(h).searchParams.get('lang'))).toEqual(['ru', 'ru', 'ru', 'ru', 'ru']);
  });

  test('progress lines count the stands’ data, never the real calendars’', async ({ page }) => {
    await seedStorage(page, { 'god-2027': { opened: { '2027-01-01': 1, '2027-01-02': 1 }, ans: { '2027-01-01': { 0: 'а' } } }, 'slovo-2027-fav': [0, 1, 2] }, { stand: true });
    await seedStorage(page, { 'god-2027': { opened: { '2027-01-01': 1 }, ans: {} }, 'slovo-2027-fav': [5] });
    const hub = await openStandHub(page);
    await expect(hub.mineGod.locator('.mh')).toHaveText('Твой 2027:');
    await expect(hub.mineGod.locator('ul.ml > li')).toHaveText(['открыто 2 окна', 'ждёт ответа: 1']);
    await expect(hub.mineSlovo).toHaveText('В избранном 3 листка.');
  });

  test('…and the real hub keeps counting the real data only', async ({ page }) => {
    await seedStorage(page, { 'god-2027': { opened: { '2027-01-01': 1, '2027-01-02': 1 }, ans: { '2027-01-01': { 0: 'а' } } }, 'slovo-2027-fav': [0, 1, 2] }, { stand: true });
    await seedStorage(page, { 'god-2027': { opened: { '2027-01-01': 1 }, ans: {} }, 'slovo-2027-fav': [5] });
    await page.clock.install({ time: new Date('2027-01-02T12:00:00+04:00') });
    const hub = new HubPage(page);
    await hub.open();
    await expect(hub.mineGod.locator('.mh')).toHaveText('Твой 2027:');
    await expect(hub.mineGod.locator('ul.ml > li')).toHaveText(['открыто 1 окно', 'ждут ответа: 2']);
    await expect(hub.mineSlovo).toHaveText('В избранном 1 листок.');
  });

  test('it runs on the stands’ clock: «Итоги» can still be finished', async ({ page }) => {
    const hub = await openStandHub(page);
    await expect(hub.chipItogi).toHaveText('Открыто до 31 января'); // site dc776d7: new chip texts
    await expect(hub.chipGod).toHaveText('Весь 2027-й год');
    await expect(hub.chipSlovo).toHaveText('Весь 2027-й год');
  });

  test('it has no service worker, like the real hub @pwa', async ({ page, browserName }) => {
    test.skip(browserName !== 'chromium', 'service worker checks run in Chromium');
    await openStandHub(page);
    await page.waitForTimeout(500);
    expect(await page.evaluate(async () => !!(await navigator.serviceWorker.getRegistration()))).toBe(false);
  });

  test('every same-site link and asset answers 200', async ({ page, request }) => {
    await openStandHub(page);
    const urls = await page.evaluate(() => {
      const out = new Set<string>();
      document.querySelectorAll<HTMLAnchorElement>('a[href]').forEach((a) => a.href.startsWith(location.origin) && out.add(a.href.split('#')[0]));
      document.querySelectorAll<HTMLImageElement>('img[src]').forEach((i) => out.add(i.src));
      document.querySelectorAll<HTMLLinkElement>('link[rel~="icon"], link[rel="apple-touch-icon"], link[rel="manifest"]').forEach((l) => out.add(l.href));
      return [...out];
    });
    expect(urls.length).toBeGreaterThan(5);
    // Both «Итоги» pages hold the real questions: only their own spoiler-safe suite may fetch them.
    const safe = urls.filter((u) => !/\/(test\/)?itogi\//.test(new URL(u).pathname));
    for (const u of safe) expect((await request.get(u)).status(), u).toBe(200);
  });
});

test.describe('«Все календари» on the stands leads to /test/ @e2e', () => {
  for (const [name, path] of [['Год с собой', ROUTES.standGod], ['Слово дня', ROUTES.standSlovo], ['Офлайн-субботы', ROUTES.standSubboty]] as const) {
    test(`${name}`, async ({ page }) => {
      await page.clock.install({ time: NOW });
      await page.goto(path, { waitUntil: 'load' });
      const home = page.locator('a#home, a.home').first();
      expect(await home.evaluate((a) => (a as HTMLAnchorElement).href)).toMatch(new RegExp(`^${BASE_URL.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}/test/(\\?lang=ru)?$`));
    });
  }
});

/**
 * Line wrapping on the stands' hub (site 7f33f7a, Б-18 / П-3 tried on the stand first): no one- or two-letter
 * word at a line end and no number cut off from its word, in the progress lines and in every text of the page.
 */
test.describe('Stands hub /test/ · no word hangs at a line end @ui', () => {
  const WIDTHS = [320, 360, 375, 390, 412, 430, 768, 1024, 1280, 1440, 1680, 1920];
  const TEXTS = ['.lead', 'section.live', 'section.soon', 'section.about', 'footer'];
  for (const lang of ['ru', 'en'] as const)
    test(`${lang.toUpperCase()}: progress lines and all texts, 320–1920 px`, async ({ page }) => {
      const o: Record<number, number> = {}, a: Record<number, Record<number, string>> = {};
      for (let d = 1; d <= 7; d++) { o[d] = 1; if (d <= 2) a[d] = { 0: 'ответ' }; }
      await seedStorage(page, { 'itogi-2026': { opened: o, ans: a }, 'god-2027': { opened: { '2027-01-01': 1, '2027-01-02': 1 }, ans: { '2027-01-01': { 0: 'а' } } }, 'slovo-2027-fav': [0, 1, 2] }, { stand: true });
      const hub = await openStandHub(page, lang);
      const found: string[] = [];
      for (const w of WIDTHS) {
        await page.setViewportSize({ width: w, height: 900 });
        await page.waitForTimeout(100);
        for (const sel of ['#mItogi', '#mGod', '#mSlovo', ...TEXTS]) {
          const l = page.locator(sel).first();
          if (!(await l.count()) || !(await l.isVisible())) continue;
          for (const h of await hangingWords(l, { shortWords: lang === 'ru' })) found.push(`${w}px ${sel}: ${h}`);
        }
      }
      void hub;
      expect(found).toEqual([]);
    });

  // Б-22 (fixed on the stand 8 Dec 2026, site 67bd7fc): «From January 2 · 52 ⏎ windows» on a wide screen.
  test('the window counts of «Coming soon» keep the number with its word, RU / EN (fixed 8 Dec 2026, Б-22)', async ({ page }) => {
    const hub = await openStandHub(page, 'ru');
    for (const lang of ['ru', 'en'] as const) {
      await hub.open({ lang });
      const kept = await hub.soonCountsKeepTogether();
      expect(kept.length, `${lang}: counts in «Coming soon»`).toBeGreaterThan(0);
      expect(kept, lang).not.toContain(false);
    }
  });
});
