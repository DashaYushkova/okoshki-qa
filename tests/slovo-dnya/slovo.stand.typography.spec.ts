import { test, expect } from '../../src/fixtures/test';
import { hangingAtWidths, TYPO_WIDTHS } from '../../src/utils/layout';
import { openStand } from './helpers';

/** No short word or number left at a line end (Б-20, stand since site 8ea5f1e). */
test.use({ reducedMotion: 'reduce' });

test.describe('Слово дня · line wrapping (Б-20) @ui', () => {
  for (const lang of ['ru', 'en'] as const) {
    const o = { shortWords: lang === 'ru' };
    test(`${lang.toUpperCase()}: the cover and its hint`, async ({ page }) => {
      await openStand(page, 1, { lang });
      expect(await hangingAtWidths(page, 'body', TYPO_WIDTHS, o)).toEqual([]);
    });

    test(`${lang.toUpperCase()}: a sheet, the catch-up button and the toolbar`, async ({ page }) => {
      await openStand(page, 9, { lang, idx: 2 });
      expect(await hangingAtWidths(page, 'body', TYPO_WIDTHS, o)).toEqual([]);
    });

    test(`${lang.toUpperCase()}: the favourites and the style sheet`, async ({ page }) => {
      const slovo = await openStand(page, 9, { lang, seed: { 'slovo-2027-fav': [1, 3] } });
      await slovo.press(slovo.favs);
      expect(await hangingAtWidths(page, '#sheet', TYPO_WIDTHS, o)).toEqual([]);
      await slovo.press(slovo.favClose);
      await slovo.press(slovo.style);
      expect(await hangingAtWidths(page, '#tsheet', TYPO_WIDTHS, o)).toEqual([]);
    });
  }

  test('«Скопировать фразу» still copies ordinary spaces', async ({ page, clipboard }) => {
    const slovo = await openStand(page, 3, { idx: 1 });
    await slovo.press(slovo.copy);
    const [t] = await clipboard.texts();
    expect(t).toBe('Страница 2');
    expect(t.includes(' ')).toBe(false);
  });
});
