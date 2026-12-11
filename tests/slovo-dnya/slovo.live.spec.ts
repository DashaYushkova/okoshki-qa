import { test, expect } from '../../src/fixtures/test';
import { ROUTES } from '../../src/data/routes';
import { SlovoPage } from '../../src/pages/SlovoPage';
import { axeViolations } from '../../src/utils/a11y';
import { at } from '../../src/utils/dates';
import { hangingAtWidths, horizontalOverflow, settle, TYPO_WIDTHS } from '../../src/utils/layout';

/**
 * The REAL «Слово дня». Spoiler-safe: only states where no phrase is ever rendered —
 * the closed cover before 1 January 2027, and the empty pad after the year is over.
 */
async function openReal(page: import('@playwright/test').Page, when: Date, lang?: 'ru' | 'en') {
  await page.clock.install({ time: when });
  const slovo = new SlovoPage(page, ROUTES.slovo);
  await slovo.open({ lang });
  await slovo.ready();
  return slovo;
}

test.describe('Слово дня (live) · before 2027 @e2e @smoke', () => {
  test.use({ reducedMotion: 'reduce' });

  test('shows a closed cover that opens on 1 January', async ({ page }) => {
    const slovo = await openReal(page, at(2026, 12, 15));
    await expect(page).toHaveTitle('Слово дня · 2027');
    await expect(slovo.cover).toHaveCount(1);
    await expect(slovo.cover.locator('.cst')).toHaveText('откроется 1 января');
    // since the release of 11 Dec 2026 (15d8711; stand 2ebd0f8): only the cover says it, the hint under the buttons is empty
    await expect(slovo.hint).toBeEmpty();
    await expect(slovo.hint).toHaveCSS('opacity', '0');
    await expect(slovo.back).toBeDisabled();
    await expect(page.getByText('Тестовый стенд')).toHaveCount(0);
  });

  test('the cover has no «Скопировать фразу» button: there is no phrase on it (site 743e1ad)', async ({ page }) => {
    await openReal(page, at(2026, 12, 15));
    await expect(page.locator('#stack button.cp')).toHaveCount(0);
  });

  test('at midnight on 1 January the cover opens without a reload (no sheet is shown)', async ({ page }) => {
    const slovo = await openReal(page, at(2026, 12, 31, 23, 59));
    await expect(slovo.cover.locator('.cst')).toHaveText('откроется 1 января');
    await expect(slovo.hint).toBeEmpty();
    await page.clock.runFor(2 * 60_000);
    await expect(slovo.cover.locator('.cst')).toHaveText('потяни вниз, чтобы начать');
    await expect(slovo.hint).toBeEmpty(); // the cover says it itself (a8741a9)
    await expect(slovo.cover).toHaveCount(1); // nothing is torn here: the first real sheet stays a surprise
  });

  test('the cover cannot be torn early: it nudges and repeats the date', async ({ page }) => {
    const slovo = await openReal(page, at(2026, 12, 31, 23, 50));
    await slovo.tearByKey();
    await expect(slovo.cover).toHaveCount(1);
    await expect(slovo.cover).toHaveClass(/\bnudge\b/);
    await expect(slovo.hint).toHaveText('календарь откроется 1 января');
    await slovo.tearByDrag();
    await expect(slovo.cover).toHaveCount(1);
  });

  test('the English cover', async ({ page }) => {
    const slovo = await openReal(page, at(2026, 12, 15), 'en');
    await expect(page).toHaveTitle('Word of the Day · 2027');
    await expect(slovo.cover.locator('.cst')).toHaveText('opens on January 1');
    await expect(slovo.home).toHaveAttribute('href', '../?lang=en');
  });

  test('styles can be tried on the cover', async ({ page }) => {
    const slovo = await openReal(page, at(2026, 12, 15));
    await slovo.chooseTheme('neon');
    await expect(page.locator('link[rel="manifest"]')).toHaveAttribute('href', 'manifest-neon.webmanifest');
    await expect(slovo.cover.locator('svg.sunset')).toHaveCount(1);
  });

  test('favourites are empty before the year starts', async ({ page }) => {
    const slovo = await openReal(page, at(2026, 12, 15));
    await slovo.press(slovo.favs);
    await expect(slovo.favEmpty).toBeVisible();
    await expect(slovo.favMinis).toHaveCount(0);
  });

  // Б-28, production since 75e1982 (cache slovo-v11): Escape closes the favourites and the style sheet, and the focus
  // goes back to the button that opened them (the cover, so nothing of 2027 is shown)
  test('Escape closes the favourites and the style sheet, the focus goes back (Б-28)', async ({ page }) => {
    const slovo = await openReal(page, at(2026, 12, 15));
    await slovo.press(slovo.favs);
    await expect(slovo.favSheet).toHaveClass(/\bon\b/);
    await page.keyboard.press('Escape');
    await expect(slovo.favSheet).not.toHaveClass(/\bon\b/);
    await expect(slovo.favs).toBeFocused();
    await slovo.press(slovo.style);
    await expect(slovo.styleSheet).toHaveClass(/\bon\b/);
    await page.keyboard.press('Escape');
    await expect(slovo.styleSheet).not.toHaveClass(/\bon\b/);
    await expect(slovo.style).toBeFocused();
    await expect(page.locator('[inert]')).toHaveCount(0);
  });

  test('«Все календари» leads to the hub in the same language', async ({ page }) => {
    const slovo = await openReal(page, at(2026, 12, 15));
    await expect(slovo.home).toHaveAttribute('href', '../?lang=ru');
  });

  test('no serious WCAG violations on the cover', async ({ page }, testInfo) => {
    await openReal(page, at(2026, 12, 15));
    expect(await axeViolations(page, testInfo, { known: 'slovo' })).toEqual([]);
  });

  test('nothing overflows', async ({ page }) => {
    await openReal(page, at(2026, 12, 15));
    expect(await horizontalOverflow(page)).toEqual([]);
  });

  test('the language switch is fully on screen on the cover', async ({ page }) => {
    const slovo = await openReal(page, at(2026, 12, 15));
    // Compare with the device screen, not the layout viewport (a too-wide page stretches the latter).
    const screen = page.viewportSize()!.width;
    for (const l of ['ru', 'en'] as const) {
      const b = (await slovo.langButton(l).boundingBox())!;
      expect(b.x, `${l} button left edge`).toBeGreaterThanOrEqual(0);
      expect(b.x + b.width, `${l} button right edge`).toBeLessThanOrEqual(screen);
    }
  });

  test('visual: the closed cover @visual', async ({ page }) => {
    await openReal(page, at(2026, 12, 15));
    await settle(page);
    await expect(page).toHaveScreenshot('slovo-live-cover.png');
  });
});

test.describe('Слово дня (live) · after 2027 @e2e', () => {
  test.use({ reducedMotion: 'reduce' });

  test('in 2028 the pad is empty and says goodbye to the year', async ({ page }) => {
    const slovo = await openReal(page, at(2028, 1, 3));
    await expect(slovo.done).toHaveClass(/\bon\b/);
    await expect(slovo.done.locator('h2')).toHaveText('Вот и весь 2027');
    await expect(slovo.done.locator('p')).toHaveText('Все листки оторваны. До встречи в новом году!');
    await expect(slovo.top).toHaveCount(0);
    await expect(slovo.stubs).toHaveCount(40);
  });

  test('the goodbye in English', async ({ page }) => {
    const slovo = await openReal(page, at(2028, 1, 3), 'en');
    await expect(slovo.done.locator('h2')).toHaveText('That was 2027');
  });
});

/**
 * No short word or number left at a line end on the real page (Б-20, Б-21; production since 75e1982, cache slovo-v11),
 * on the closed cover before 2027: no phrase is ever rendered there.
 */
test.describe('Слово дня (live) · line wrapping on the cover (Б-20) @ui', () => {
  test.use({ reducedMotion: 'reduce' });
  for (const lang of ['ru', 'en'] as const)
    test(`${lang.toUpperCase()}: no word hangs at a line end, 320–1920 px`, async ({ page }) => {
      await openReal(page, at(2026, 12, 15), lang);
      expect(await hangingAtWidths(page, 'body', TYPO_WIDTHS, { shortWords: lang === 'ru' })).toEqual([]);
    });
});
