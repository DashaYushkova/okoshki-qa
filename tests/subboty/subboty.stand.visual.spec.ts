import { test, expect } from '../../src/fixtures/test';
import { settle } from '../../src/utils/layout';
import { flyAndLand, landedFlights, openStand, openStarted, T } from './helpers';

/**
 * «Офлайн-субботы» stand as pixel snapshots, every step of a Saturday (Dasha, 10 Dec 2026, 19:59: «добавь
 * максимально»). The cover, the boarding pass in flight, the logbook and the board are in subboty.stand.quality.spec.ts.
 * Placeholder content only; the stand's panel is masked where its clock could tick. Baselines come from CI.
 */
test.describe('Офлайн-субботы · every step @visual', () => {
  test.use({ reducedMotion: 'reduce' });
  type Page = import('@playwright/test').Page;
  const shot = async (page: Page, target: 'page' | string, name: string) => {
    await settle(page);
    const mask = [page.locator('#sStand, #stand, .stand-now').first()];
    if (target === 'page') await expect(page).toHaveScreenshot(name, { fullPage: true, mask, timeout: 30_000 });
    else await expect(page.locator(target).first()).toHaveScreenshot(name, { mask, timeout: 30_000 });
  };

  test('English cover', async ({ page }) => {
    await openStand(page, T.newYearsEve, { lang: 'en' });
    await shot(page, 'page', 'subboty-cover-en.png');
  });

  test('the first Saturday before take-off, with the boarding pass', async ({ page }) => {
    await openStarted(page, T.firstSaturday);
    await shot(page, 'page', 'subboty-before-takeoff.png');
  });

  test('in flight with checked baggage', async ({ page }) => {
    const s = await openStarted(page, T.firstSaturday);
    await s.button('Взлёт').click();
    const box = s.app.getByRole('textbox', { name: 'Сдать в багаж' });
    for (const t of ['книга', 'плед', 'термос с чаем']) { await box.fill(t); await s.button('Сдать').click(); }
    await shot(page, 'page', 'subboty-in-flight-baggage.png');
  });

  test('landed, the shade still down', async ({ page }) => {
    const s = await openStarted(page, T.firstSaturday);
    await s.button('Взлёт').click();
    await s.addHours(3);
    await s.button('Посадка').click();
    await shot(page, 'page', 'subboty-landed.png');
  });

  test('the logbook: a free answer, the pull question with its chips, the envelope, the rating', async ({ page }) => {
    const s = await openStarted(page, T.firstSaturday);
    await flyAndLand(s);
    await s.app.locator('#ta').fill('Долгая прогулка вдоль реки и обед без телефона');
    await shot(page, '#app section[data-focus]', 'subboty-log-answer.png');
    for (let i = 0; i < 6; i++) await s.button('Дальше').click();
    await shot(page, '#app section[data-focus]', 'subboty-log-pull.png');
    await s.button('Дальше').click();
    await s.button('Дальше').click();
    await shot(page, '#app section[data-focus]', 'subboty-log-envelope.png');
    await s.button('Достать конверт').last().click();
    await expect(s.app.locator('.letter')).toBeVisible();
    await expect(s.app.locator('#ta')).toBeVisible();
    await shot(page, '#app section[data-focus]', 'subboty-log-bonus.png');
    await s.button('Дальше').click();
    await shot(page, '#app section[data-focus]', 'subboty-log-rate.png');
    await s.app.locator('.rate button', { hasText: '4' }).click();
    await s.button('Записать в журнал').click();
    await shot(page, 'page', 'subboty-flight-done.png');
  });

  test('the baggage tab', async ({ page }) => {
    const s = await openStarted(page, T.firstSaturday);
    await s.button('Взлёт').click();
    const box = s.app.getByRole('textbox', { name: 'Сдать в багаж' });
    for (const t of ['книга', 'плед']) { await box.fill(t); await s.button('Сдать').click(); }
    await s.tab(/Багаж/).click();
    await shot(page, 'page', 'subboty-baggage-tab.png');
  });

  test('the board after five flights, and a flight card', async ({ page }) => {
    const s = await openStand(page, T.secondSaturday + 24 * 7 * 3 + 48, { state: landedFlights(5, { rate: 5, pulls: ['tired'] }) });
    await s.tab('Табло').click();
    await shot(page, 'page', 'subboty-board-five.png');
    await s.app.locator('section.board tr, section.board li, section.board [role=row]').nth(1).click().catch(() => undefined);
    if (await page.locator('[role=dialog]').count()) await shot(page, '[role=dialog]', 'subboty-flight-card.png');
  });

  test('the board on the first Saturday, with the settings card', async ({ page }) => {
    const s = await openStarted(page, T.firstSaturday);
    await s.tab('Табло').click();
    await shot(page, 'page', 'subboty-board-first.png');
  });

  for (const step of [2, 3, 4])
    test(`the guide, step ${step} of 4`, async ({ page }) => {
      await openStand(page, T.newYearsEve, { guide: true });
      for (let i = 1; i < step; i++) await page.getByRole('dialog').getByRole('button', { name: 'Дальше' }).click();
      await shot(page, '[role=dialog]', `subboty-guide-step${step}.png`);
    });
});
