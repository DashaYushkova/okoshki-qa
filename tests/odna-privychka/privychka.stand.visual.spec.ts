import { test, expect } from '../../src/fixtures/test';
import { settle } from '../../src/utils/layout';
import { day, habit, noonOf, openAt } from './helpers';

/**
 * Pixel snapshots of the «Одна привычка» stand (placeholder windows). The tamagotchi is set in Pixelify Sans with
 * patched Cyrillic letters (site 9ab1584): the heading and the window card catch a letter that changes again.
 * Baselines come from CI.
 */
test.describe('Одна привычка · visual snapshots @visual', () => {
  test.use({ reducedMotion: 'reduce' });
  const PET = { h: habit(['d', 'm', 'x'], { start: day(1, 1), design: 'pet', name: 'Прицепи одну привычку', mini: 'Крошечная: ы, ь, ъ' }) };

  test('tamagotchi: the heading «Одна привычка»', async ({ page }) => {
    await openAt(page, noonOf(day(1, 4)), { state: PET });
    await settle(page);
    await expect(page.locator('h1')).toHaveScreenshot('privychka-pet-heading.png');
  });

  test('tamagotchi: the window card', async ({ page }) => {
    await openAt(page, noonOf(day(1, 4)), { state: PET });
    await settle(page);
    await expect(page.locator('section.card', { has: page.locator('.msg') })).toHaveScreenshot('privychka-pet-window.png');
  });
});
