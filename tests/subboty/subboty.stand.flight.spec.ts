import { test, expect } from '../../src/fixtures/test';
import { readStorage } from '../../src/utils/storage';
import { flyAndLand, openStand, openStarted, T } from './helpers';

/** A Saturday as a flight: boarding pass, take-off when the internet goes off, landing in the evening. */
test.describe('Офлайн-субботы · a flight @e2e', () => {
  test.use({ reducedMotion: 'reduce' });

  test('the cover explains the idea and offers a boarding pass', async ({ page }) => {
    const s = await openStand(page, T.newYearsEve);
    await expect(s.h1).toHaveText('Офлайн-субботы');
    await expect(s.app.getByRole('heading', { level: 2 })).toHaveText('52 рейса без сети');
    await expect(s.app).toContainText('Первый рейс — 2 января');
    await expect(s.button('Получить посадочный талон')).toBeVisible();
    await expect(s.tabs).toHaveCount(0);
  });

  test('getting a pass reveals the three tabs', async ({ page }) => {
    const s = await openStarted(page, T.newYearsEve);
    await expect(s.app.getByRole('tab')).toHaveText(['Рейс', 'Багаж', 'Табло']);
    await expect(s.tab('Рейс')).toHaveAttribute('aria-selected', 'true');
    expect((await readStorage<{ started: boolean; first: number }>(page, 'subboty-2027', { stand: true }))!.started).toBe(true);
  });

  test('before boarding the pass shows flight OS 001 on 2 January and a countdown', async ({ page }) => {
    const s = await openStarted(page, T.newYearsEve);
    await expect(s.app).toContainText('Следующий рейс через 1 день');
    await expect(s.app).toContainText('OS 001');
    await expect(s.app).toContainText('2 янв');
    await expect(s.button('Взлёт')).toHaveCount(0);
  });

  test('the first flight boards a day early, on Friday 1 January', async ({ page }) => {
    const s = await openStarted(page, T.earlyBoarding);
    await expect(s.app).toContainText('Посадка на первый рейс уже открыта');
    await expect(s.button('Взлёт')).toBeVisible();
  });

  test('the second Saturday is flight OS 002', async ({ page }) => {
    const s = await openStarted(page, T.secondSaturday);
    await expect(s.app).toContainText('Сегодня рейс без сети');
    await expect(s.app).toContainText('OS 002');
    await expect(s.app).toContainText('9 янв');
  });

  test('take-off stamps the time and starts the in-flight timer', async ({ page }) => {
    const s = await openStarted(page, T.firstSaturday);
    await s.button('Взлёт').click();
    await expect(s.button('Взлёт: 10:00')).toBeVisible();
    await expect(s.app).toContainText('В полёте 0 ч 00 мин');
    await s.addHours(3);
    await expect(s.app).toContainText('В полёте 3 ч 00 мин');
    await expect(s.passValue('Без сети')).toHaveText('3 ч 00');
  });

  test('take-off can be cancelled', async ({ page }) => {
    const s = await openStarted(page, T.firstSaturday);
    await s.button('Взлёт').click();
    await s.button('Отменить взлёт').click();
    await expect(s.button('Взлёт')).toBeVisible();
    await expect(s.button('Взлёт: —')).toBeVisible();
  });

  test('landing stamps the time and computes the offline duration', async ({ page }) => {
    const s = await openStarted(page, T.firstSaturday);
    await s.button('Взлёт').click();
    await s.addHours(6);
    await s.button('Посадка').click();
    await expect(s.button('Посадка: 16:00')).toBeVisible();
    await expect(s.passValue('Без сети')).toHaveText('6 ч 00');
    await expect(s.button('Поднять шторку')).toBeVisible();
  });

  test('«Ещё в полёте?» undoes the landing', async ({ page }) => {
    const s = await openStarted(page, T.firstSaturday);
    await s.button('Взлёт').click();
    await s.button('Посадка').click();
    await s.button('Ещё в полёте? Вернуться в полёт').click();
    await expect(s.button('Посадка', true)).toBeVisible();
    await expect(s.button('Посадка: —')).toBeVisible();
  });

  test('take-off time can be corrected on the pass', async ({ page }) => {
    const s = await openStarted(page, T.firstSaturday);
    await s.button('Взлёт').click();
    await s.addHours(3);
    await s.button('Взлёт: 10:00').click();
    const input = s.app.locator('input[data-time="t1"]');
    await input.fill('08:30'); // fill() fires input + change
    await expect(s.button('Взлёт: 08:30')).toBeVisible();
    await expect(s.app).toContainText('В полёте 4 ч 30 мин');
  });

  test('a landing after midnight still counts the whole flight', async ({ page }) => {
    const s = await openStarted(page, T.firstSaturday);
    await s.button('Взлёт').click();
    await s.addHours(15); // 01:00 on Sunday
    await s.button('Посадка').click();
    await expect(s.passValue('Без сети')).toHaveText('15 ч 00');
  });

  test('the logbook opens behind the raised shade', async ({ page }) => {
    const s = await openStarted(page, T.firstSaturday);
    await flyAndLand(s);
    await expect(s.app.locator('.lbl')).toHaveText('Бортовой журнал · Момент');
    await expect(s.app.locator('#ta')).toHaveAttribute('placeholder', 'Пара слов в журнал');
    await expect(s.button('Закрыть')).toBeVisible();
    await expect(s.app.locator('.dots i')).toHaveCount(10);
    await expect(s.app.locator('.dots i.on')).toHaveCount(1);
  });

  test('a cancelled flight is shown after Monday 4:00 if the Saturday was skipped', async ({ page }) => {
    const s = await openStarted(page, T.firstSaturday);
    await s.addHours(42); // Saturday 10:00 → Monday 04:00, when the window closes
    await s.tab('Табло').click();
    await expect(s.app.getByRole('button', { name: /02\.01 OS 001 ОТМЕНЁН/ })).toBeVisible();
  });
});
