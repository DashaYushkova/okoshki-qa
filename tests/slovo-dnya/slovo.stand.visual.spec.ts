import { test, expect } from '../../src/fixtures/test';
import { settle } from '../../src/utils/layout';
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
