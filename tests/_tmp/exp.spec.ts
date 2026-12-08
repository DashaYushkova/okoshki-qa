import { test, expect } from '../../src/fixtures/test';
import { flyAndLand, openStarted, T } from '../subboty/helpers';
test.use({ reducedMotion: 'reduce' });
test('A: take-off edited after landing', async ({ page }) => {
  const s = await openStarted(page, T.firstSaturday);
  await s.button('Взлёт').click();
  await s.addHours(3);
  await s.button('Посадка').click();
  console.log('A before', await s.passValue('Без сети').textContent());
  await s.button(/^Взлёт: /).click();
  await s.app.locator('input[data-time="t1"]').fill('14:00');
  console.log('A after t1=14:00', await s.passValue('Без сети').textContent(), '| t2 input', await s.app.locator('input[data-time="t2"]').count());
  await s.button(/^Посадка: /).click().catch(() => {});
  console.log('A t2 inputs after click', await s.app.locator('input[data-time="t2"]').count());
});
test('B: never landed, Monday', async ({ page }) => {
  const s = await openStarted(page, T.firstSaturday);
  await s.button('Взлёт').click();
  await s.addHours(43); // Monday 05:00
  console.log('B app', (await s.app.innerText()).replace(/\s+/g, ' ').slice(0, 300));
  await s.tab('Табло').click();
  console.log('B board row', await s.app.getByRole('button', { name: /02\.01/ }).first().innerText().catch(() => '-'));
});
test('C: unland after logbook started', async ({ page }) => {
  const s = await openStarted(page, T.firstSaturday);
  await flyAndLand(s);
  await s.app.locator('#ta').fill('ответ 1');
  await s.button('Дальше').click();
  console.log('C unland visible in logbook', await s.button(/Ещё в полёте/).count());
  await s.tab('Табло').click();
  await s.tab(/Суббота|Рейс/).first().click().catch(() => {});
  console.log('C tabs', await s.app.getByRole('tab').allInnerTexts());
});
