import { test, expect } from '../../src/fixtures/test';
import { readStorage, seedStorage } from '../../src/utils/storage';
import { openStand } from './helpers';

/**
 * Б-29 (stand since site 4b317a2): the stand panel of «Слово дня», like «Год с собой»'s #gStand: the stand date,
 * «+1 день», «Месяц →», «Сначала», a stand-day key that can be written before loading.
 */
test.describe('Слово дня · the stand panel (Б-29) @e2e', () => {
  test.use({ reducedMotion: 'reduce' });
  const panel = (p: import('@playwright/test').Page) => p.locator('#sStand');
  const now = (p: import('@playwright/test').Page) => p.locator('#sNow');

  test('a labelled panel at the bottom shows the stand date; the corner badge is gone', async ({ page }) => {
    await openStand(page, 2);
    await expect(panel(page)).toBeVisible();
    await expect(panel(page)).toHaveAttribute('role', 'region');
    await expect(panel(page)).toHaveAttribute('aria-label', 'Панель тестового стенда');
    await expect(now(page)).toHaveText(/^Сб,\s2\sянваря\s2027\s·\s\d\d:\d\d$/);
    await expect(page.locator('#sHead')).toHaveText('Тестовый стенд · заглушки');
    await expect(page.locator('body > :not(#sStand)').getByText(/Тестовый стенд/)).toHaveCount(0); // no corner badge any more
  });

  test('«+1 день» moves the stand a day on, and the next sheet can be torn', async ({ page }) => {
    const slovo = await openStand(page, 2);
    await expect(slovo.date.locator('.n')).toHaveText('2');
    const before = (await now(page).textContent())!.replace(/\s+/g, ' ');
    await page.locator('#sDay').click();
    await expect(now(page)).toHaveText(/^Вс,\s3\sянваря\s2027\s·\s\d\d:\d\d$/);
    expect((await now(page).textContent())!.replace(/\s+/g, ' ').slice(-5)).toBe(before.slice(-5)); // same time of day
    await slovo.tearByKey();
    await expect(slovo.date.locator('.n')).toHaveText('3');
  });

  test('«Месяц →» goes to the first of the next month at noon', async ({ page }) => {
    await openStand(page, 2);
    await page.locator('#sMonth').click();
    await expect(now(page)).toHaveText(/^Пн,\s1\sфевраля\s2027\s·\s12:00$/);
    expect(String(await readStorage(page, 'slovo-stand-day', { stand: true }))).toMatch(/^2027-02-01T12:00/);
  });

  test('«Сначала» wipes the stand and starts from 1 January at noon, on the cover', async ({ page }) => {
    // state made through the page itself: seeded keys would come back on reload
    const slovo = await openStand(page, 9);
    await slovo.fav.click();
    expect(await slovo.favNumber()).toBe(1);
    await page.locator('#sReset').click();
    await expect(now(page)).toHaveText(/^Пт,\s1\sянваря\s2027\s·\s12:00$/);
    expect(String(await readStorage(page, 'slovo-stand-day', { stand: true }))).toMatch(/^2027-01-01T12:00/);
    expect(await readStorage(page, 'slovo-2027-fav', { stand: true })).toBeFalsy();
    expect(await slovo.favNumber()).toBe(0);
    await expect(slovo.cover).toBeVisible();
  });

  test('a stand day written before loading opens the stand on that day', async ({ page }) => {
    await seedStorage(page, { 'slovo-stand-day': '2027-01-20T09:30' }, { stand: true });
    const slovo = await openStand(page, 2);
    await expect(now(page)).toHaveText(/^Ср,\s20\sянваря\s2027\s·\s09:3\d$/);
    await expect(slovo.date.locator('.n')).toHaveText('20');
  });

  test('in English, and the labels follow the language switch at once', async ({ page }) => {
    await openStand(page, 2, { lang: 'en' });
    await expect(panel(page)).toHaveAttribute('aria-label', 'Test stand panel');
    await expect(page.locator('#sDay')).toHaveText('+1 day');
    await expect(page.locator('#sMonth')).toHaveText('Month →');
    await expect(page.locator('#sReset')).toHaveText('Start over');
    await expect(now(page)).toHaveText(/^Sat,\sJanuary\s2,\s2027\s·\s\d\d:\d\d$/);
    await page.locator('#lang button[data-l="ru"]').click();
    await expect(page.locator('#sDay')).toHaveText('+1 день');
    await expect(panel(page)).toHaveAttribute('aria-label', 'Панель тестового стенда');
  });

  test('the calendar stays above the panel: the toolbar is not covered', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    const slovo = await openStand(page, 2);
    const [bar, p] = await Promise.all([slovo.favs.boundingBox(), panel(page).boundingBox()]);
    expect(bar!.y + bar!.height).toBeLessThanOrEqual(p!.y + 1);
  });

  // Б-31 (fixed on the stand 8 Dec 2026, site fcc304e): on short screens (a 1280×720 laptop, 320×568) the panel
  // covered the lower edge of «ещё N листков до сегодня · перейти сразу». Paper and Neon (whose hint sits lower).
  // П-6 (10 Dec 2026; fixed in 3b4a03a): with the share row the panel covered «Сразу к сегодняшнему листку» on 320×568;
  // below 700 px of height the panel is one compact line now.
  for (const theme of ['paper', 'neon'] as const)
    test(`the panel covers no control of the calendar, ${theme} (fixed 8 Dec 2026, Б-31)`, async ({ page }) => {
      const covered: string[] = [];
      for (const [w, h] of [[1280, 720], [1440, 900], [390, 844], [320, 568], [768, 1024]] as const) {
        await page.setViewportSize({ width: w, height: h });
        await openStand(page, 31, { idx: 0, seed: { 'slovo-theme': JSON.stringify(theme) } }); // the catch-up button is on
        await expect(page.locator('#catch')).toHaveClass(/\bon\b/);
        for (const sel of ['#catch', '#back', '#favs', '#thm', '#snd', '#home']) {
          const hit = await page.locator(sel).evaluate((e) => {
            const b = e.getBoundingClientRect();
            if (!b.width || !b.height) return true;
            const at = (y: number) => { const t = document.elementFromPoint(b.left + b.width / 2, y); return !!t && (t === e || e.contains(t)); };
            return at(b.top + b.height / 2) && at(b.bottom - 2);
          });
          if (!hit) covered.push(`${w}×${h} ${sel}`);
        }
      }
      await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute('content', theme === 'neon' ? '#12052a' : '#d9ccbb'); // the style really applied
      expect(covered, 'П-6 fixed in 3b4a03a: nothing covered, 320×568 included').toEqual([]);
    });

  // П-6 (3b4a03a, Dasha 11 Dec 2026: «с нормальным для глаза выравниванием между элементами»): the share row, 12 px,
  // «Сразу к сегодняшнему листку», 12 px, the stand panel — on short and tall screens, in every style
  for (const theme of ['paper', 'neon', 'glass'] as const)
    test(`${theme}: share row → 12 px → «Сразу к сегодняшнему листку» → 12 px → the panel (П-6, Б-51)`, async ({ page }) => {
      const gaps: string[] = [], under: string[] = [];
      for (const [w, h] of [[320, 568], [360, 640], [375, 667], [390, 844], [1280, 720]] as const) {
        await page.setViewportSize({ width: w, height: h });
        await openStand(page, 31, { idx: 0, seed: { 'slovo-theme': JSON.stringify(theme) } });
        await expect(page.locator('#catch')).toHaveClass(/\bon\b/);
        const [row, c, panel] = await Promise.all(['#shTg', '#catch', '#sStand'].map((q) => page.locator(q).evaluate((e) => { const r = e.getBoundingClientRect(); return { top: r.top, bottom: r.bottom }; })));
        const a = Math.round(c.top - row.bottom), b = Math.round(panel.top - c.bottom);
        if (Math.abs(a - 12) > 1) gaps.push(`${w}×${h}: share row → catch-up ${a} px`);
        if (Math.abs(b - 12) > 1) under.push(`${w}×${h}: catch-up → panel ${b} px`);
      }
      expect(gaps, 'share row → catch-up').toEqual([]);
      // Б-51, fixed on the stand in e49c70b: 12 px down to the panel's outer edge, its 2 px border included (±1 px:
      // 11.3 px in «Неон» at 320×568, where the sheet stops at its 188 px minimum)
      expect(under, 'catch-up → panel (bug 51)').toEqual([]);
    });

  test('a mouse click on «перейти сразу» works on a 1280×720 laptop (Б-31)', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 720 });
    const slovo = await openStand(page, 31, { idx: 0 });
    await slovo.press(slovo.catchUp);
    await expect(slovo.date.locator('.n')).toHaveText('31');
    await expect(slovo.catchUp).not.toHaveClass(/\bon\b/);
  });
});
