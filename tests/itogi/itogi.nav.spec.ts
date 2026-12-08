import { test, expect } from '../../src/fixtures/test';
import { at } from '../../src/utils/dates';
import { seedStorage } from '../../src/utils/storage';
import { openItogi, SPOILER_SAFE } from './helpers';

/**
 * ‹ › in a window lead to the nearest opened windows. Spoiler-safe: only window 1 is ever shown; other
 * windows are only marked opened in storage, and the buttons are read by their target number
 * (data-go), never clicked and never read as text. The full there-and-back walk is covered on the
 * «Год с собой» stand, which picks its neighbours the same way.
 */
test.use({ ...SPOILER_SAFE, reducedMotion: 'reduce' });

const nav = (page: import('@playwright/test').Page) => page.locator('#sheet button.nav');
const opened = (...ds: number[]) => ({ 'itogi-2026': { opened: Object.fromEntries(ds.map((d) => [d, 1])), ans: {} } });

test.describe('Итоги · moving between windows @e2e', () => {
  test('on 1 December the first window is also the newest: no ‹ and no ›', async ({ page }) => {
    const it = await openItogi(page, at(2026, 12, 1));
    await it.openDoor(1);
    await expect(nav(page)).toHaveCount(0);
  });

  test('window 1 alone, a week later: still nothing to move to', async ({ page }) => {
    const it = await openItogi(page, at(2026, 12, 8));
    await it.openDoor(1);
    await expect(nav(page)).toHaveCount(0);
  });

  test('with windows 1–8 opened, window 1 leads only forward, to window 2', async ({ page }) => {
    await seedStorage(page, opened(1, 2, 3, 4, 5, 6, 7, 8));
    const it = await openItogi(page, at(2026, 12, 8));
    await it.openDoor(1);
    await expect(nav(page)).toHaveCount(1);
    await expect(nav(page)).toHaveAttribute('data-go', '2');
  });

  test('windows that were never opened are skipped', async ({ page }) => {
    await seedStorage(page, opened(1, 4));
    const it = await openItogi(page, at(2026, 12, 8));
    await it.openDoor(1);
    await expect(nav(page)).toHaveAttribute('data-go', '4');
  });

  test('the buttons are real buttons, reachable from the keyboard', async ({ page }) => {
    await seedStorage(page, opened(1, 2));
    const it = await openItogi(page, at(2026, 12, 8));
    await it.openDoor(1);
    await expect(nav(page)).toHaveJSProperty('tagName', 'BUTTON');
    await nav(page).focus();
    await expect(nav(page)).toBeFocused();
  });

  test('‹ › never lead to a window that is still locked (fixed 8 Dec 2026)', async ({ page }) => {
    await seedStorage(page, opened(1, 20));
    const it = await openItogi(page, at(2026, 12, 8));
    await it.openDoor(1);
    await expect(page.locator('#sheet button.nav[data-go="20"]')).toHaveCount(0);
    await expect(nav(page)).toHaveCount(0);
  });

  test('a window marked opened for today is still reachable', async ({ page }) => {
    await seedStorage(page, opened(1, 8));
    const it = await openItogi(page, at(2026, 12, 8));
    await it.openDoor(1);
    await expect(nav(page)).toHaveAttribute('data-go', '8');
  });
});
