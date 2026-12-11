import { test, expect } from '../../src/fixtures/test';
import { settle } from '../../src/utils/layout';
import { holdClock, standDay } from '../../src/utils/dates';
import { openStand } from './helpers';

test.describe('Слово дня · visual snapshots @visual', () => {
  test.use({ reducedMotion: 'reduce' });

  test('cover on 1 January', async ({ page }) => {
    await openStand(page, 1);
    await settle(page);
    await expect(page).toHaveScreenshot('slovo-cover.png');
  });

  for (const theme of ['paper', 'neon', 'glass'] as const) {
    test(`a sheet in the ${theme} style`, async ({ page }) => {
      // Frosted glass (backdrop-filter) takes WebKit's software renderer on CI a while to settle.
      if (theme === 'glass') test.slow();
      await openStand(page, 5, { idx: 4, seed: { 'slovo-theme': JSON.stringify(theme), 'slovo-2027-hinted': true } });
      await settle(page);
      await expect(page).toHaveScreenshot(`slovo-sheet-${theme}.png`, theme === 'glass' ? { timeout: 40_000 } : {});
    });
  }

  test('favourites', async ({ page }) => {
    const slovo = await openStand(page, 9, { seed: { 'slovo-2027-fav': [0, 3, 6], 'slovo-2027-hinted': true } });
    await slovo.press(slovo.favs);
    await settle(page);
    await expect(page).toHaveScreenshot('slovo-favourites.png');
  });

  test('English sheet', async ({ page }) => {
    await openStand(page, 5, { lang: 'en', seed: { 'slovo-2027-hinted': true } });
    await settle(page);
    await expect(page).toHaveScreenshot('slovo-sheet-en.png');
  });
});

/**
 * More of the stand as pixel snapshots (Dasha, 10 Dec 2026, 19:59): the bottom bar, the style sheet, a saved sheet,
 * the copy message, the heart, the catch-up button and the panel. The panel's clock (#sNow) is masked.
 */
test.describe('Слово дня · more screens @visual', () => {
  test.use({ reducedMotion: 'reduce' });
  type Page = import('@playwright/test').Page;
  const shot = async (page: Page, target: 'page' | string, name: string) => {
    await settle(page);
    const mask = [page.locator('#sNow')];
    if (target === 'page') await expect(page).toHaveScreenshot(name, { mask, timeout: 30_000 });
    else await expect(page.locator(target).first()).toHaveScreenshot(name, { mask, timeout: 30_000 });
  };
  const SEED = { 'slovo-2027-hinted': true };

  test('a sheet with its heart on', async ({ page }) => {
    const slovo = await openStand(page, 5, { idx: 4, seed: SEED });
    await slovo.press(slovo.fav);
    await shot(page, 'page', 'slovo-sheet-heart.png');
  });

  test('the copy message', async ({ page }) => {
    const slovo = await openStand(page, 5, { idx: 4, seed: SEED });
    await settle(page);
    // the message hides itself after a moment: on a slow phone the shot (and a baseline) caught the sheet without it
    await holdClock(page, standDay(5));
    await slovo.press(slovo.copy);
    await expect(slovo.copyMsg).toBeVisible();
    await expect(page.locator('#stack .page:not(.fly)').first()).toHaveScreenshot('slovo-copied.png', { mask: [page.locator('#sNow')], timeout: 30_000 });
  });

  test('the style sheet', async ({ page }) => {
    const slovo = await openStand(page, 5, { idx: 4, seed: SEED });
    await slovo.press(slovo.style);
    await shot(page, '#tsheet', 'slovo-style-sheet.png');
  });

  test('a saved sheet opened from the favourites', async ({ page }) => {
    const slovo = await openStand(page, 9, { seed: { ...SEED, 'slovo-2027-fav': [0, 3, 6] } });
    await slovo.press(slovo.favs);
    await slovo.press(slovo.favMinis.last());
    await expect(slovo.view).toHaveClass(/\bon\b/);
    await shot(page, '#view', 'slovo-saved-sheet.png');
  });

  test('the catch-up button with sheets left to tear', async ({ page }) => {
    const slovo = await openStand(page, 30, { idx: 0, seed: SEED });
    await expect(slovo.catchUp).toBeVisible();
    await shot(page, 'page', 'slovo-catch-up.png');
  });

  test('the stand panel', async ({ page }) => {
    await openStand(page, 5, { idx: 4, seed: SEED });
    await shot(page, '#sStand', 'slovo-panel.png');
  });

  test('English cover', async ({ page }) => {
    await openStand(page, 1, { lang: 'en' });
    await shot(page, 'page', 'slovo-cover-en.png');
  });
});
