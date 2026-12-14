import { test, expect } from '../../src/fixtures/test';
import { axeViolations } from '../../src/utils/a11y';
import { horizontalOverflow, settle, smallTapTargets } from '../../src/utils/layout';
import { flyAndLand, landedFlights, openStand, openStarted, T } from './helpers';

test.describe('Офлайн-субботы · accessibility, layout and visuals @a11y @ui', () => {
  test.use({ reducedMotion: 'reduce' });

  test('cover: no serious WCAG violations', async ({ page }, testInfo) => {
    await openStand(page, T.newYearsEve);
    expect(await axeViolations(page, testInfo, { known: 'subboty', include: '#app' })).toEqual([]);
  });

  test('flight: no serious WCAG violations', async ({ page }, testInfo) => {
    const s = await openStarted(page, T.firstSaturday);
    await s.button('Взлёт').click();
    expect(await axeViolations(page, testInfo, { known: 'subboty', include: '#app' })).toEqual([]);
  });

  test('logbook: no serious WCAG violations', async ({ page }, testInfo) => {
    const s = await openStarted(page, T.firstSaturday);
    await flyAndLand(s);
    expect(await axeViolations(page, testInfo, { known: 'subboty', include: '#app' })).toEqual([]);
  });

  test('seat pocket and letter: no serious WCAG violations', async ({ page }, testInfo) => {
    const s = await openStarted(page, T.firstSaturday);
    await flyAndLand(s);
    for (let i = 0; i < 8; i++) await s.button('Дальше').click();
    expect(await axeViolations(page, testInfo, { known: 'subboty', include: '#app' }), 'pocket').toEqual([]);
    await s.button('Достать конверт').last().click();
    expect(await axeViolations(page, testInfo, { known: 'subboty', include: '#app' }), 'letter').toEqual([]);
  });

  for (const [lang, next, name] of [['ru', 'Дальше', 'Достать конверт · Рейс 01'], ['en', 'Next', 'Take out the envelope · Flight 01']] as const) {
    test(`the envelope is named with the text it shows (WCAG 2.5.3; fixed 8 Dec 2026) · ${lang}`, async ({ page }, testInfo) => {
      const s = await openStarted(page, T.firstSaturday, { lang });
      await flyAndLand(s);
      for (let i = 0; i < 8; i++) await s.button(next).click();
      await expect(s.app.locator('button.env')).toHaveAttribute('aria-label', name);
      expect(await axeViolations(page, testInfo, { only: ['label-content-name-mismatch'], include: '#app' })).toEqual([]);
    });
  }

  test('the pass stack lies under the stand panel (fixed 8 Dec 2026: passes covered «Сначала» on phones)', async ({ page }) => {
    const s = await openStand(page, T.secondSaturday + 48);
    await s.pressStand(page.locator('#tDemo'));
    await s.tab('Табло').click();
    for (const id of ['#tReset', '#tDemo', '#tSat']) {
      const onTop = await page.evaluate((sel) => {
        const b = document.querySelector(sel) as HTMLElement;
        b.scrollIntoView({ block: 'center' });
        const r = b.getBoundingClientRect();
        const el = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
        return !!el && (el === b || b.contains(el));
      }, id);
      expect(onTop, `${id} is on top`).toBe(true);
    }
    await page.locator('#tReset').click(); // a real tap, not a dispatched event
    await s.closeGuide();
    await expect(s.button('Получить посадочный талон')).toBeVisible();
  });

  test('the flight card lies above the pass stack', async ({ page }) => {
    const s = await openStand(page, T.secondSaturday + 48);
    await s.pressStand(page.locator('#tDemo'));
    await s.tab('Табло').click();
    await s.app.locator('button.br').first().click(); // «Пример» moves the stand on, so take any row
    const close = page.getByRole('dialog').getByRole('button', { name: 'Закрыть' });
    await close.click(); // fails if a pass catches the tap
    await expect(page.getByRole('dialog')).toHaveCount(0);
  });

  test('the flight card closes with Escape and gives focus back to its row', async ({ page }) => {
    const s = await openStarted(page, T.firstSaturday);
    await s.tab('Табло').click();
    const row = s.app.getByRole('button', { name: /09\.01 Рейс 02/i });
    await row.click();
    const dialog = page.getByRole('dialog', { name: 'Рейс 02' });
    await expect(dialog).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(dialog).toHaveCount(0);
    await expect(row).toBeFocused();
  });

  test('the flight card «Закрыть» also gives focus back to its row', async ({ page }) => {
    const s = await openStarted(page, T.firstSaturday);
    await s.tab('Табло').click();
    const row = s.app.getByRole('button', { name: /09\.01 Рейс 02/i });
    await row.click();
    await page.getByRole('dialog', { name: 'Рейс 02' }).getByRole('button', { name: 'Закрыть' }).click();
    await expect(row).toBeFocused();
  });

  for (const key of ['Tab', 'Shift+Tab'] as const) {
    test(`${key} stays inside the flight card`, async ({ page, browserName }) => {
      test.skip(browserName === 'webkit', 'Safari does not move focus to buttons with Tab by default');
      const s = await openStarted(page, T.firstSaturday);
      await s.tab('Табло').click();
      await s.app.getByRole('button', { name: /09\.01 Рейс 02/i }).click();
      await expect(page.getByRole('dialog', { name: 'Рейс 02' })).toBeVisible();
      for (let i = 0; i < 4; i++) {
        await page.keyboard.press(key);
        expect(await page.evaluate(() => !!document.activeElement?.closest('[role=dialog]')), `after ${key} ×${i + 1}`).toBe(true);
      }
    });
  }

  test('the page under the flight card is inert while it is open', async ({ page }) => {
    const s = await openStarted(page, T.firstSaturday);
    await s.tab('Табло').click();
    await s.app.getByRole('button', { name: /09\.01 Рейс 02/i }).click();
    const dialog = page.getByRole('dialog', { name: 'Рейс 02' });
    await expect(dialog).toBeVisible();
    // rendered siblings only: scripts and the like (e.g. the visit counter Cloudflare adds in production) have nothing to
    // reach, nor has an element that is not drawn (the stand's «▴» button while the panel is shown, c8a3e43)
    const inert = () => page.evaluate(() => { const d = document.querySelector('[role=dialog]'); return [...document.body.children].filter((c) => (!d || !c.contains(d)) && !['SCRIPT', 'STYLE', 'LINK', 'META', 'NOSCRIPT', 'TEMPLATE'].includes(c.tagName) && getComputedStyle(c).display !== 'none').map((c) => (c as HTMLElement).inert); });
    expect((await inert()).every(Boolean)).toBe(true);
    await page.keyboard.press('Escape');
    expect((await inert()).some(Boolean)).toBe(false);
  });

  test('board: no serious WCAG violations', async ({ page }, testInfo) => {
    const s = await openStand(page, T.secondSaturday + 48, { state: landedFlights(2) });
    await s.tab('Табло').click();
    expect(await axeViolations(page, testInfo, { known: 'subboty', include: '#app' })).toEqual([]);
  });

  test('primary red buttons meet AA contrast (fixed 7 Dec 2026: was 3.9:1)', async ({ page }, testInfo) => {
    await openStand(page, T.newYearsEve);
    expect(await axeViolations(page, testInfo, { only: ['color-contrast'], include: '#app .btn' })).toEqual([]);
  });

  test('the «Как это работает» link on the cover meets AA contrast (fixed 7 Dec 2026: was 2.95:1)', async ({ page }, testInfo) => {
    await openStand(page, T.newYearsEve);
    expect(await axeViolations(page, testInfo, { only: ['color-contrast'], include: '#app .linkbtn' })).toEqual([]);
  });

  test('tabs use the tablist pattern', async ({ page }) => {
    const s = await openStarted(page, T.firstSaturday);
    await expect(s.tabs).toBeVisible();
    await s.tab(/Багаж/).click();
    await expect(s.tab(/Багаж/)).toHaveAttribute('aria-selected', 'true');
    await expect(s.tab('Рейс')).toHaveAttribute('aria-selected', 'false');
  });

  test('the app region announces changes politely', async ({ page }) => {
    const s = await openStand(page, T.newYearsEve);
    await expect(s.app).toHaveAttribute('aria-live', 'polite');
  });

  test('the flight card is a modal dialog that takes focus', async ({ page }) => {
    const s = await openStarted(page, T.firstSaturday);
    await s.tab('Табло').click();
    await s.app.getByRole('button', { name: /09\.01 Рейс 02/i }).click();
    const dialog = page.getByRole('dialog', { name: 'Рейс 02' });
    await expect(dialog).toHaveAttribute('aria-modal', 'true');
    await expect(dialog.getByRole('button', { name: 'Закрыть' })).toBeFocused();
  });

  for (const [name, go] of [
    ['cover', async (p: import('@playwright/test').Page) => { await openStand(p, T.newYearsEve); }],
    ['flight', async (p: import('@playwright/test').Page) => { const s = await openStarted(p, T.firstSaturday); await s.button('Взлёт').click(); }],
    ['board', async (p: import('@playwright/test').Page) => { const s = await openStand(p, T.secondSaturday + 48, { state: landedFlights(2) }); await s.tab('Табло').click(); await s.button('Все 52 рейса').click(); }],
  ] as const) {
    test(`${name}: nothing overflows and controls are tappable`, async ({ page }) => {
      await go(page);
      await settle(page);
      expect(await horizontalOverflow(page)).toEqual([]);
      expect(await smallTapTargets(page, '#app')).toEqual([]);
    });
  }

  test.describe('visual snapshots @visual', () => {
    test('cover', async ({ page }) => {
      await openStand(page, T.newYearsEve);
      await settle(page);
      await expect(page).toHaveScreenshot('subboty-cover.png', { fullPage: true });
    });
    test('boarding pass in flight', async ({ page }) => {
      const s = await openStarted(page, T.firstSaturday);
      await s.button('Взлёт').click();
      await settle(page);
      await expect(page).toHaveScreenshot('subboty-in-flight.png', { fullPage: true });
    });
    test('logbook', async ({ page }) => {
      const s = await openStarted(page, T.firstSaturday);
      await flyAndLand(s);
      await settle(page);
      await expect(s.app.locator('section.log')).toHaveScreenshot('subboty-logbook.png');
    });
    test('departures board', async ({ page }) => {
      const s = await openStand(page, T.secondSaturday + 48, { state: landedFlights(2) });
      await s.tab('Табло').click();
      await settle(page);
      await expect(s.app.locator('section.board').first()).toHaveScreenshot('subboty-board.png');
    });
  });
});
