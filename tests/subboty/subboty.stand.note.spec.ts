import { test, expect } from '../../src/fixtures/test';
import { flyAndLand, landedFlights, openStand, openStarted, standHours, T } from './helpers';

/**
 * «Записка из прошлой субботы» (prevNote): before take-off, the next flight shows the answer to the previous
 * flight's bonus question, when that bonus question is marked as a note. On the stand only flight 01's
 * placeholder has the mark (Б-32, site fcc304e); the real surprises are never opened here.
 */
type Entry = { a: Record<string, string>; pull: string[]; rate: number; done: boolean; t1: number; t2: number };
function flightsWithBonus(n: number, sur: Record<number, string>) {
  const s = landedFlights(n) as unknown as { e: Record<number, Entry> };
  for (const [i, text] of Object.entries(sur)) s.e[+i].a.sur = text;
  return s;
}
const note = (p: import('@playwright/test').Page) => p.locator('#app section.pocket').filter({ has: p.locator('.on2') });
const thirdSaturday = standHours(1, 16, 10);

test.describe('Офлайн-субботы · a note from last Saturday (Б-32) @e2e', () => {
  test.use({ reducedMotion: 'reduce' });

  test('flight 02 shows the answer to flight 01’s bonus question before take-off', async ({ page }) => {
    const s = await openStand(page, T.secondSaturday, { state: flightsWithBonus(1, { 0: 'записка себе на неделю' }) });
    await expect(note(page)).toHaveCount(1);
    await expect(note(page).locator('.on2')).toHaveText('Записка из прошлой субботы');
    await expect(note(page).locator('.q')).toHaveText('записка себе на неделю');
    await expect(s.button(/^Взлёт$/)).toBeVisible();
  });

  test('in English', async ({ page }) => {
    await openStand(page, T.secondSaturday, { lang: 'en', state: flightsWithBonus(1, { 0: 'a note to myself' }) });
    await expect(note(page).locator('.on2')).toHaveText('A note from last Saturday');
    await expect(note(page).locator('.q')).toHaveText('a note to myself');
  });

  test('no answer to the bonus question, no note', async ({ page }) => {
    await openStand(page, T.secondSaturday, { state: landedFlights(1) });
    await expect(note(page)).toHaveCount(0);
  });

  test('a blank answer is no note either', async ({ page }) => {
    await openStand(page, T.secondSaturday, { state: flightsWithBonus(1, { 0: '' }) });
    await expect(note(page)).toHaveCount(0);
  });

  test('the note stays through the flight and is gone after landing', async ({ page }) => {
    const s = await openStand(page, T.secondSaturday, { state: flightsWithBonus(1, { 0: 'в полёт с собой' }) });
    await expect(note(page)).toHaveCount(1);
    await s.button(/^Взлёт$/).click();
    await expect(note(page).locator('.q')).toHaveText('в полёт с собой');
    await s.addHours(3);
    await s.button(/^Посадка$/).click();
    await expect(note(page)).toHaveCount(0);
  });

  test('a bonus question without the note mark leaves no note: flight 03 after flight 02', async ({ page }) => {
    await openStand(page, thirdSaturday, { state: flightsWithBonus(2, { 0: 'первая', 1: 'вторая' }) });
    await expect(note(page)).toHaveCount(0);
  });

  test('the answer is shown as plain text, never as markup', async ({ page }) => {
    await openStand(page, T.secondSaturday, { state: flightsWithBonus(1, { 0: '<b>жирно</b> & <img src=x onerror=alert(1)>' }) });
    await expect(note(page).locator('.q')).toHaveText('<b>жирно</b> & <img src=x onerror=alert(1)>');
    await expect(note(page).locator('.q b, .q img')).toHaveCount(0);
  });

  test('end to end: answer the bonus question on flight 01, find it before flight 02', async ({ page }) => {
    const s = await openStarted(page, T.firstSaturday);
    await flyAndLand(s);
    for (let i = 0; i < 8; i++) await s.button('Дальше').click();
    await s.button('Достать конверт').last().click();
    await s.app.locator('#ta').fill('ответ из конверта');
    await s.button('Дальше').click();
    await s.app.locator('.rate button', { hasText: '4' }).click();
    await s.button('Записать в журнал').click();
    await s.addHours(T.secondSaturday - T.firstSaturday - 3);
    await expect(note(page).locator('.q')).toHaveText('ответ из конверта');
  });
});
