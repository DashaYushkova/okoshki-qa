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

  test('known issue: the envelope is named with the text it shows (WCAG 2.5.3)', async ({ page }, testInfo) => {
    test.fail(true, 'button.env is named «Достать конверт» but shows «рейс 01» — see docs/FINDINGS.md');
    const s = await openStarted(page, T.firstSaturday);
    await flyAndLand(s);
    for (let i = 0; i < 8; i++) await s.button('Дальше').click();
    expect(await axeViolations(page, testInfo, { only: ['label-content-name-mismatch'], include: '#app' })).toEqual([]);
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
    await s.app.getByRole('button', { name: /09\.01 OS 002/ }).click();
    const dialog = page.getByRole('dialog', { name: 'OS 002' });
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
