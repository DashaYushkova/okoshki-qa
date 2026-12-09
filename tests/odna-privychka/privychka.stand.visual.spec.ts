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

  // site 2791384: the patched pixel 5 next to an S, in the three weights the tamagotchi uses
  test('tamagotchi: «15 25 S» in Pixelify Sans 400, 500 and 600', async ({ page }) => {
    await openAt(page, noonOf(day(1, 4)), { state: PET });
    await page.evaluate(async () => {
      const box = document.createElement('div');
      box.id = 'qa-digits';
      box.style.cssText = 'position:fixed;left:0;top:0;z-index:99;background:#fff;color:#000;padding:8px;font:32px/1.2 "Pixelify Sans";letter-spacing:0';
      for (const w of [400, 500, 600]) { const line = document.createElement('div'); line.style.fontWeight = String(w); line.textContent = '15 25 S'; box.append(line); }
      document.body.append(box);
      await document.fonts.ready;
    });
    await expect(page.locator('#qa-digits')).toHaveScreenshot('privychka-pet-digits.png');
  });
});
