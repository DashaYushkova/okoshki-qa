import { test, expect } from '../../src/fixtures/test';
import { ROUTES } from '../../src/data/routes';
import { SubbotyPage } from '../../src/pages/SubbotyPage';
import { axeViolations } from '../../src/utils/a11y';
import { at } from '../../src/utils/dates';
import { horizontalOverflow, settle } from '../../src/utils/layout';

/**
 * The REAL «Офлайн-субботы». Spoiler-safe: the weekly surprise is decoded only when its Saturday
 * opens and only shown after the envelope, so these tests stop before the logbook.
 */
async function openReal(page: import('@playwright/test').Page, when: Date, lang?: 'ru' | 'en') {
  await page.clock.install({ time: when });
  const s = new SubbotyPage(page, ROUTES.subboty);
  await s.open({ lang });
  return s;
}

test.describe('Офлайн-субботы (live) @e2e @smoke', () => {
  test.use({ reducedMotion: 'reduce' });

  test('opens on the cover with no stand panel', async ({ page }) => {
    const s = await openReal(page, at(2026, 12, 20));
    await expect(page).toHaveTitle('Офлайн-субботы');
    await expect(s.app.getByRole('heading', { level: 2 })).toHaveText('52 рейса без сети');
    await expect(page.locator('.sbx')).toHaveCount(0);
    await expect(s.home).toHaveAttribute('href', '../');
  });

  for (const [d, days] of [[20, 12], [26, 6], [31, 1]] as const) {
    test(`on ${d} December the pass counts ${days} day(s) to boarding (1 January, 4:00)`, async ({ page }) => {
      const s = await openReal(page, at(2026, 12, d, 12));
      await s.start();
      await expect(s.app).toContainText(new RegExp(`Следующий рейс через ${days} (день|дня|дней)`));
    });
  }

  test('boarding opens on Friday 1 January at 4:00, a day early', async ({ page }) => {
    const before = await openReal(page, at(2027, 1, 1, 3, 30));
    await before.start();
    await expect(before.button('Взлёт')).toHaveCount(0);
    await page.clock.setSystemTime(at(2027, 1, 1, 4, 30));
    await before.reload();
    await expect(before.app).toContainText('Посадка на первый рейс уже открыта');
    await expect(before.button('Взлёт')).toBeVisible();
  });

  test('a real take-off and landing on the first Saturday', async ({ page }) => {
    const s = await openReal(page, at(2027, 1, 2, 9, 15));
    await s.start();
    await s.button('Взлёт').click();
    await expect(s.button('Взлёт: 09:15')).toBeVisible();
    await page.clock.fastForward('06:00:00');
    await s.reload();
    await s.button('Посадка').click();
    await expect(s.button('Посадка: 15:15')).toBeVisible();
    await expect(s.passValue('Без сети')).toHaveText('6 ч 00');
  });

  test('English cover', async ({ page }) => {
    const s = await openReal(page, at(2026, 12, 20), 'en');
    await expect(s.app.getByRole('heading', { level: 2 })).toHaveText('52 offline flights');
    await expect(s.home).toHaveAttribute('href', '../?lang=en');
  });

  test('cover: no serious WCAG violations and no overflow', async ({ page }, testInfo) => {
    await openReal(page, at(2026, 12, 20));
    expect(await axeViolations(page, testInfo, { known: 'subboty' })).toEqual([]);
    expect(await horizontalOverflow(page)).toEqual([]);
  });

  test('visual: the real cover @visual', async ({ page }) => {
    await openReal(page, at(2026, 12, 20));
    await settle(page);
    await expect(page).toHaveScreenshot('subboty-live-cover.png', { fullPage: true });
  });
});
