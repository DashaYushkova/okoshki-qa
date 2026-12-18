import { test, expect, expectKnownBug } from '../../src/fixtures/test';
import { withoutKnownHanging } from '../../src/data/known-issues';
import { BASE_URL } from '../../src/config/env';
import { ROUTES } from '../../src/data/routes';
import { HubPage } from '../../src/pages/HubPage';
import { hangingWords, unGluedDashes } from '../../src/utils/layout';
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
    // sections by date since c2d46ec: on 2 January «Последние дни» («Итоги») first, then «Новые в январе»
    expect(await hub.cards.evaluateAll((cs) => cs.map((c) => c.id))).toEqual(['cItogi', 'aHab', 'aGod', 'aSlovo', 'aSub']);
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
    const cards = '.live a.cal:not([hidden])';
    expect(await hrefs(page, cards)).toEqual([abs('/test/itogi/'), abs('/test/odna-privychka/?lang=ru'), abs('/test/god-s-soboy/?lang=ru'), abs('/test/slovo-dnya/?lang=ru'), abs('/test/subboty/?lang=ru')]);
    await hub.langButton('en').click();
    await expect.poll(() => hrefs(page, cards)).toEqual([abs('/test/itogi/?lang=en'), abs('/test/odna-privychka/?lang=en'), abs('/test/god-s-soboy/?lang=en'), abs('/test/slovo-dnya/?lang=en'), abs('/test/subboty/?lang=en')]);
  });

  test('a card opens its stand', async ({ page }) => {
    const hub = await openStandHub(page);
    await hub.god.click();
    await expect(page).toHaveURL(/\/test\/god-s-soboy\/\?lang=ru$/);
    await expect(page.locator('#gStand')).toBeVisible();
  });

  test('a strip at the bottom links every stand, «Итоги» first (site 69346f7)', async ({ page }) => {
    await openStandHub(page);
    const strip = page.getByRole('navigation', { name: 'Тестовые стенды' });
    await expect(strip).toBeVisible();
    await expect(strip.locator('b')).toHaveText('Тестовый стенд');
    await expect(strip.getByRole('link')).toHaveText(['Итоги года', 'Год с собой', 'Слово дня', 'Офлайн-субботы', 'Одна привычка']);
    expect(await hrefs(page, '#tStand a')).toEqual(['/test/itogi/', '/test/god-s-soboy/', '/test/slovo-dnya/', '/test/subboty/', '/test/odna-privychka/'].map((p) => abs(`${p}?lang=ru`)));
    const box = (await strip.boundingBox())!;
    expect(Math.round(box.y + box.height)).toBe(page.viewportSize()!.height);
    const padding = await page.evaluate(() => parseFloat(getComputedStyle(document.body).paddingBottom));
    expect(padding).toBeGreaterThanOrEqual(Math.floor(box.height));
  });

  test('the strip in English', async ({ page }) => {
    await openStandHub(page, 'en');
    const strip = page.getByRole('navigation', { name: 'Test stands' });
    await expect(strip.locator('b')).toHaveText('Test stand');
    await expect(strip.getByRole('link')).toHaveText(['Year in Review', 'A Year With Yourself', 'Word of the Day', 'Offline Saturdays', 'One Habit']);
  });

  test('the English strip keeps the language when it leads to a stand (fixed 8 Dec 2026, Б-16)', async ({ page }) => {
    await openStandHub(page, 'en');
    for (const h of await hrefs(page, '#tStand a')) expect(new URL(h).searchParams.get('lang'), h).toBe('en');
  });

  test('switching RU / EN changes the strip at once', async ({ page }) => {
    const hub = await openStandHub(page);
    await hub.langButton('en').click();
    const strip = page.getByRole('navigation', { name: 'Test stands' });
    await expect(strip.getByRole('link')).toHaveText(['Year in Review', 'A Year With Yourself', 'Word of the Day', 'Offline Saturdays', 'One Habit']);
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
    await expect(hub.chipItogi).toHaveText('До 10 января'); // site dfe4269: «Итоги» stay open until 10 January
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
  const TEXTS = ['.lead', '#rows', 'section.soon', 'section.project', 'section.about', 'section.contacts', 'footer'];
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
      const rest = withoutKnownHanging('hub', found);
      expect(rest).toEqual([]);
    });

  // Б-58 (13 Dec 2026), as on the real hub: a markup check, the same on every machine
  test('RU: a dash never starts a line, it is glued to the word before it (Б-58)', async ({ page }) => {
    await openStandHub(page, 'ru');
    let n = 0;
    for (const sel of TEXTS) {
      const l = page.locator(sel).first();
      if (await l.count()) n += await unGluedDashes(l);
    }
    await expectKnownBug('Б-58', () => expect(n, 'spaced dashes after a breakable space').toBe(0));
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

/**
 * The stands' hub, 10 December 2026 (stand only, waiting for their release): cards that line up row by row (69346f7),
 * the chip and a short count on one line (030179d, Dasha 21:05), a quieter progress block (030179d), «О проекте» first
 * in the footer (030179d), the TBC beneficiary as Wise writes it (69346f7) and the plain «Boosty» button (9f6e90c).
 */
test.describe('Stands hub /test/ · cards and footer of 10 December @ui', () => {
  const sp = (s: string | null) => (s ?? '').replace(/ /g, ' ').trim();

  for (const [lang, counts] of [['ru', ['31 окно', '365 окон', '365 листков']], ['en', ['31 windows', '365 windows', '365 sheets']]] as const)
    test(`${lang.toUpperCase()}: the chip and the short count share one line on every card, 320–1920 px`, async ({ page }) => {
      await openStandHub(page, lang);
      // sections by date since c2d46ec: on 2 January «Итоги» first, then «Одна привычка» (25 steps) and the yearly ones
      expect((await page.locator('.live a.cal:not([hidden]) .meta > span:not(.chip)').allTextContents()).map(sp)).toEqual([counts[0], lang === 'ru' ? '25 шагов' : '25 steps', ...counts.slice(1), lang === 'ru' ? '52 рейса' : '52 flights']); // «52 рейса» since bug 53 (e49c70b)
      for (const w of [320, 390, 768, 1280, 1920]) {
        await page.setViewportSize({ width: w, height: 900 });
        const off = await page.locator('.live a.cal:not([hidden]) .meta').evaluateAll((ms) => ms.map((m) => {
          const [a, b] = [...m.children].map((c) => c.getBoundingClientRect());
          return Math.abs((a.top + a.bottom) / 2 - (b.top + b.bottom) / 2);
        }));
        expect(Math.max(...off), `${w}px: centres of the chip and the count`).toBeLessThanOrEqual(2);
      }
    });

  test('cards in one row share their rows: chip line, title, text, progress and link start at the same height', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 1000 });
    await openStandHub(page);
    // sections by date since c2d46ec: on 2 January «Итоги» alone and wide, then «Новые в январе» two and two; titles are h3
    const tops = await page.locator('.live a.cal:not([hidden])').evaluateAll((cards) => cards.map((c) =>
      ['.meta', 'h3', 'p', '.mine', '.go'].map((s) => Math.round(c.querySelector(s)!.getBoundingClientRect().top))));
    expect(tops).toHaveLength(5);
    for (const row of [[1, 2], [3, 4]])
      for (const [i, part] of ['.meta', 'h3', 'p', '.mine', '.go'].entries()) {
        const col = row.map((r) => tops[r][i]);
        expect(Math.max(...col) - Math.min(...col), `${part}, cards ${row.join(' and ')}`).toBeLessThanOrEqual(1);
      }
  });

  test('the progress block is quieter: a heading in the title serif, muted 14 px lines', async ({ page }) => {
    const hub = await openStandHub(page);
    await expect(hub.mineItogi.locator('.mh')).toHaveCSS('font-family', /Yeseva One/);
    await expect(hub.mineItogi.locator('.mh')).toHaveCSS('font-size', '17px');
    const [li, mine] = await Promise.all([hub.mineItogi.locator('li').first(), hub.mineItogi].map((l) => l.evaluate((e) => [getComputedStyle(e).fontSize, getComputedStyle(e).color])));
    expect(li).toEqual(['14px', mine[1]]);
  });

  // «О проекте»: see hub.cards.spec.ts › «the main page of this release» (two paragraphs and two tiles since ce3b7d9)

  test('the TBC beneficiary reads «P/E Darya Yushkova», and Boosty is just «Boosty» (RU and EN)', async ({ page }) => {
    const hub = await openStandHub(page);
    await expect(page.locator('.pay', { hasText: 'TBC Bank' }).locator('.pmeta')).toContainText('P/E Darya Yushkova');
    const boosty = page.locator('a[href="https://boosty.to/okoshki/donate"]');
    await expect(boosty).toHaveText('Boosty ↗');
    await hub.langButton('en').click();
    await expect(boosty).toHaveText('Boosty ↗');
  });
});

/**
 * The «Одна привычка» card on the stands' main page plays a short looped video of its three designs over the still
 * picture (dfddfa8, then 5519616: it starts moving at once, ?v=2; Dasha approved 19:41, 17 Dec 2026).
 */
test.describe('Hub stand · the «Одна привычка» card video (dfddfa8, 5519616) @ui', () => {
  const card = (page: import('@playwright/test').Page) => page.locator('#aHab .pic.hab');

  test('one muted, looping, hidden-from-readers video over the still, which stays the card background', async ({ page, request }) => {
    const hub = new HubPage(page, ROUTES.standHub);
    await hub.open();
    await expect(card(page).locator('video')).toHaveCount(1);
    const v = await card(page).locator('video').evaluate((x) => {
      const u = new URL((x as HTMLVideoElement).src);
      return {
        src: u.pathname.replace(/^.*\//, '') + u.search,
        attrs: ['muted', 'playsinline', 'autoplay', 'loop'].filter((a) => x.hasAttribute(a)),
        hidden: x.getAttribute('aria-hidden'),
        clicks: getComputedStyle(x).pointerEvents,
        still: getComputedStyle(x.parentElement!).backgroundImage,
      };
    });
    expect(v).toEqual({ src: 'privychka-card.mp4?v=2', attrs: ['muted', 'playsinline', 'autoplay', 'loop'], hidden: 'true', clicks: 'none', still: expect.stringContaining('privychka-card.jpg') });
    const res = await request.get(`${BASE_URL}${ROUTES.standHub}privychka-card.mp4?v=2`);
    expect(res.status()).toBe(200);
    expect((await res.body()).subarray(4, 8).toString('latin1'), 'an MP4').toBe('ftyp');
  });

  test('the card link still works: the video does not catch the tap', async ({ page }) => {
    const hub = new HubPage(page, ROUTES.standHub);
    await hub.open();
    // on small screens the card starts below the fold (iphone-se, galaxy-s9), and scrolled just into view its middle
    // sits under the stand panel at the bottom (#tStand): bring it to the middle of the screen
    await card(page).evaluate((e) => e.scrollIntoView({ block: 'center' }));
    const box = (await card(page).boundingBox())!;
    const hit = await page.evaluate(([x, y]) => (document.elementFromPoint(x, y) as Element | null)?.closest('a')?.getAttribute('href') ?? null, [box.x + box.width / 2, box.y + box.height / 2]);
    expect(hit, 'the middle of the picture belongs to the card link').toMatch(/odna-privychka/);
  });

  test.describe('with «reduce motion»', () => {
    test.use({ reducedMotion: 'reduce' });
    test('no video: the still stays', async ({ page }) => {
      const hub = new HubPage(page, ROUTES.standHub);
      await hub.open();
      await expect(card(page)).toBeVisible();
      await expect(card(page).locator('video')).toHaveCount(0);
    });
  });
});
