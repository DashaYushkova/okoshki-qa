import { test, expect } from '../../src/fixtures/test';
import { hangingAtWidths, TYPO_WIDTHS } from '../../src/utils/layout';
import { readStorage } from '../../src/utils/storage';
import { flyAndLand, openStand, openStarted, T } from './helpers';

/** No short word or number left at a line end (Б-20, stand since site 8ea5f1e). */
test.use({ reducedMotion: 'reduce' });

test.describe('Офлайн-субботы · line wrapping (Б-20) @ui', () => {
  for (const lang of ['ru', 'en'] as const) {
    const o = { shortWords: lang === 'ru' };
    test(`${lang.toUpperCase()}: the guide`, async ({ page }) => {
      await openStand(page, T.firstSaturday, { lang, guide: true });
      expect(await hangingAtWidths(page, 'body', TYPO_WIDTHS, o)).toEqual([]);
    });

    test(`${lang.toUpperCase()}: the flight, the board and the baggage`, async ({ page }) => {
      const s = await openStarted(page, T.firstSaturday, { lang });
      expect(await hangingAtWidths(page, 'body', TYPO_WIDTHS, o)).toEqual([]);
      for (const tab of [/Табло|Board/, /Багаж|Baggage/]) {
        await s.tab(tab).click();
        expect(await hangingAtWidths(page, 'body', TYPO_WIDTHS, o), String(tab)).toEqual([]);
      }
    });

    test(`${lang.toUpperCase()}: the logbook after landing`, async ({ page }) => {
      const s = await openStarted(page, T.firstSaturday, { lang });
      await flyAndLand(s);
      expect(await hangingAtWidths(page, 'body', TYPO_WIDTHS, o)).toEqual([]);
    });
  }

  test('a logbook answer is kept exactly as typed', async ({ page }) => {
    const s = await openStarted(page, T.firstSaturday);
    await flyAndLand(s);
    await s.app.locator('#ta').fill('я в лесу и 3 часа');
    await s.button('Дальше').click();
    const st = await readStorage<{ e?: Record<string, { a?: Record<string, string> }> }>(page, 'subboty-2027', { stand: true });
    expect(Object.values(st?.e?.['0']?.a ?? {})).toContain('я в лесу и 3 часа');
  });
});
