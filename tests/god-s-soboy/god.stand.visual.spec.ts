import { test, expect } from '../../src/fixtures/test';
import { settle } from '../../src/utils/layout';
import { answerDoor, jan, openStand } from './helpers';

/** Pixel snapshots of the stand (placeholder content, January design only). */
test.describe('Год с собой · visual snapshots @visual', () => {
  test.use({ reducedMotion: 'reduce' });

  test('calendar on 5 January with one answered window', async ({ page }) => {
    const god = await openStand(page, 5);
    await answerDoor(god, jan(3), 'x');
    await settle(page);
    await expect(page).toHaveScreenshot('god-calendar.png');
  });

  test('month grid only', async ({ page }) => {
    const god = await openStand(page, 12);
    await settle(page);
    await expect(god.grid).toHaveScreenshot('god-grid.png');
  });

  test('an open window', async ({ page }) => {
    const god = await openStand(page, 5);
    await god.openDoor(jan(5));
    await god.answer('Тихое утро');
    await settle(page);
    await expect(page.locator('#sheet')).toHaveScreenshot('god-window.png');
  });

  test('the book', async ({ page }) => {
    const god = await openStand(page, 4);
    for (const d of [1, 2, 4]) await answerDoor(god, jan(d), `запись ${d}`);
    await god.bookOpen.click();
    await settle(page);
    await expect(page.locator('#bsheet')).toHaveScreenshot('god-book.png');
  });

  test('English calendar', async ({ page }) => {
    await openStand(page, 5, { lang: 'en' });
    await settle(page);
    await expect(page).toHaveScreenshot('god-calendar-en.png');
  });
});
