import { test, expect, expectKnownBug } from '../../src/fixtures/test';
import { withoutKnownHanging } from '../../src/data/known-issues';
import { hangingAtWidths, TYPO_WIDTHS, unGluedDashes } from '../../src/utils/layout';
import { readStorage } from '../../src/utils/storage';
import { flyAndLand, openStand, openStarted, T } from './helpers';

/** No short word or number left at a line end (Б-20, stand since site 8ea5f1e). */
test.use({ reducedMotion: 'reduce' });

test.describe('Офлайн-субботы · line wrapping (Б-20) @ui', () => {
  for (const lang of ['ru', 'en'] as const) {
    const o = { shortWords: lang === 'ru' };
    test(`${lang.toUpperCase()}: the guide`, async ({ page }) => {
      await openStand(page, T.firstSaturday, { lang, guide: true });
      expect(withoutKnownHanging('subboty', await hangingAtWidths(page, 'body', TYPO_WIDTHS, o))).toEqual([]);
    });

    test(`${lang.toUpperCase()}: the flight, the board and the baggage`, async ({ page }) => {
      const s = await openStarted(page, T.firstSaturday, { lang });
      expect(withoutKnownHanging('subboty', await hangingAtWidths(page, 'body', TYPO_WIDTHS, o))).toEqual([]);
      for (const tab of [/Табло|Board/, /Багаж|Baggage/]) {
        await s.tab(tab).click();
        expect(withoutKnownHanging('subboty', await hangingAtWidths(page, 'body', TYPO_WIDTHS, o)), String(tab)).toEqual([]);
      }
    });

    test(`${lang.toUpperCase()}: the logbook after landing`, async ({ page }) => {
      const s = await openStarted(page, T.firstSaturday, { lang });
      await flyAndLand(s);
      expect(withoutKnownHanging('subboty', await hangingAtWidths(page, 'body', TYPO_WIDTHS, o))).toEqual([]);
    });
  }

  // Б-58 (13 Dec 2026), as on the real page: a markup check (a count only), the same on every machine
  test('RU: a dash never starts a line on the cover and in the guide (Б-58)', async ({ page }) => {
    await openStand(page, T.firstSaturday, { lang: 'ru', guide: true });
    const n = await unGluedDashes(page.locator('body'));
    await expectKnownBug('Б-58', () => expect(n, 'spaced dashes after a breakable space').toBe(0));
  });

  test('a logbook answer is kept exactly as typed', async ({ page }) => {
    const s = await openStarted(page, T.firstSaturday);
    await flyAndLand(s);
    await s.app.locator('#ta').fill('я в лесу и 3 часа');
    await s.button('Дальше').click();
    const st = await readStorage<{ e?: Record<string, { a?: Record<string, string> }> }>(page, 'subboty-2027', { stand: true });
    expect(Object.values(st?.e?.['0']?.a ?? {})).toContain('я в лесу и 3 часа');
  });
});
