import { test, expect } from '../../src/fixtures/test';
import { openStand } from './helpers';

test.describe('Год с собой · stand smoke @smoke', () => {
  test.use({ reducedMotion: 'reduce' });

  test('opens on its stand day with the full January grid', async ({ page }) => {
    const god = await openStand(page, 5);
    await expect(page).toHaveTitle('Год с собой · тест');
    await expect(god.h1).toHaveText('Год с собой');
    await expect(god.monthName).toHaveText('Январь');
    await expect(god.doors).toHaveCount(31);
    await expect(god.total).toHaveText('365');
    await expect(god.opened).toHaveText('0');
    await expect(god.answered).toHaveText('0');
  });

  test('is clearly marked as a test stand and hidden from search engines', async ({ page }) => {
    await openStand(page, 1);
    await expect(page.getByText('Тестовый стенд · заглушки')).toBeVisible();
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', /noindex/);
  });

  test('a window can be opened, answered and closed', async ({ page }) => {
    const god = await openStand(page, 3);
    await god.openDoor('2027-01-03');
    await expect(page.getByRole('dialog')).toBeVisible();
    await god.answer('Первая запись');
    await expect(god.saveState).toHaveText('Сохранено');
    await god.closeSheet();
    await expect(god.answered).toHaveText('1');
  });

  test('«Все календари» leads back to the stands’ hub /test/ (since site 38ce5eb)', async ({ page }) => {
    const god = await openStand(page, 1);
    await expect(god.home).toHaveAttribute('href', '../');
    expect(await god.home.evaluate((a) => new URL((a as HTMLAnchorElement).href).pathname)).toBe('/test/');
    await expect(god.home).toHaveText('Все календари');
  });
});
