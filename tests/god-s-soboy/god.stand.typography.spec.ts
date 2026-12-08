import { test, expect } from '../../src/fixtures/test';
import { hangingAtWidths, TYPO_WIDTHS } from '../../src/utils/layout';
import { readStorage } from '../../src/utils/storage';
import { answerDoor, jan, openStand } from './helpers';

/**
 * No short word or number left at a line end (Б-20, stand since site 8ea5f1e): a one- or two-letter word or a
 * number is glued to the next word with a no-break space, on every text the page shows, also text that appears later.
 * Fields people type into are left alone.
 */
test.use({ reducedMotion: 'reduce' });

test.describe('Год с собой · line wrapping (Б-20) @ui', () => {
  for (const lang of ['ru', 'en'] as const) {
    const o = { shortWords: lang === 'ru' };
    // Б-21 (fixed on the stand 8 Dec 2026, site 67bd7fc): «Windows opened: <b>0</b> of 365» broke as «0 ⏎ of» at 320 px.
    test(`${lang.toUpperCase()}: the calendar page`, async ({ page }) => {
      await openStand(page, 5, { lang });
      expect(await hangingAtWidths(page, 'body', TYPO_WIDTHS, o)).toEqual([]);
    });

    test(`${lang.toUpperCase()}: the counter keeps its number with the next word, also after it changes (Б-21)`, async ({ page }) => {
      const god = await openStand(page, 5, { lang });
      const glued = () => page.locator('#cOpen').evaluate((b) => /^\u00a0/.test(b.nextSibling?.textContent ?? ''));
      expect(await glued()).toBe(true);
      const before = await page.locator('#cOpen').textContent();
      await god.door(jan(5)).click();
      await page.locator('#veil.on').waitFor();
      await god.closeSheet();
      await expect(page.locator('#cOpen')).not.toHaveText(before ?? '');
      expect(await glued()).toBe(true);
    });

    test(`${lang.toUpperCase()}: an open window`, async ({ page }) => {
      const god = await openStand(page, 5, { lang });
      await god.door(jan(5)).click();
      await page.locator('#veil.on').waitFor();
      expect(await hangingAtWidths(page, '#sheet', TYPO_WIDTHS, o)).toEqual([]);
    });

    test(`${lang.toUpperCase()}: the book`, async ({ page }) => {
      const god = await openStand(page, 5, { lang });
      await answerDoor(god, jan(1), 'ответ');
      await god.bookOpen.click();
      await page.locator('#bveil.on').waitFor();
      expect(await hangingAtWidths(page, '#bsheet', TYPO_WIDTHS, o)).toEqual([]);
    });
  }

  test('an answer is kept exactly as typed: no no-break spaces get into it', async ({ page }) => {
    const god = await openStand(page, 5);
    await answerDoor(god, jan(1), 'я в доме и 7 окон');
    const st = await readStorage<{ ans?: Record<string, Record<string, string>> }>(page, 'god-2027', { stand: true });
    expect(Object.values(st?.ans?.[jan(1)] ?? {})).toEqual(['я в доме и 7 окон']);
  });
});
