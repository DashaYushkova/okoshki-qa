import { test, expect } from '../../src/fixtures/test';
import { settle } from '../../src/utils/layout';
import { holdClock, standDay } from '../../src/utils/dates';
import { answerDoor, jan, openStand, openStandAt } from './helpers';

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

/**
 * More of the stand as pixel snapshots (Dasha, 10 Dec 2026, 19:59: «добавь максимально»): windows of every kind, the
 * locked-month message, the letter card before and on its day, the cards on the side, the panel, other months and
 * years. Placeholder content only; the panel's clock (#gNow) ticks, so it is masked. Baselines come from CI.
 */
test.describe('Год с собой · more screens @visual', () => {
  test.use({ reducedMotion: 'reduce' });
  type Page = import('@playwright/test').Page;
  const shot = async (page: Page, target: 'page' | string, name: string) => {
    await settle(page);
    const mask = [page.locator('#gNow')];
    if (target === 'page') await expect(page).toHaveScreenshot(name, { fullPage: true, mask, timeout: 30_000 });
    else await expect(page.locator(target).first()).toHaveScreenshot(name, { mask, timeout: 30_000 });
  };

  test('a Sunday window (3 January)', async ({ page }) => {
    const god = await openStand(page, 5);
    await god.openDoor(jan(3));
    await shot(page, '#sheet', 'god-window-sunday.png');
  });

  test('a window addressed to «Он»', async ({ page }) => {
    const god = await openStand(page, 5);
    await god.gender('m').click();
    await god.openDoor(jan(5));
    await shot(page, '#sheet', 'god-window-he.png');
  });

  test('an English window', async ({ page }) => {
    const god = await openStand(page, 5, { lang: 'en' });
    await god.openDoor(jan(5));
    await shot(page, '#sheet', 'god-window-en.png');
  });

  test('a window with every field filled in and the save line', async ({ page }) => {
    const god = await openStand(page, 10);
    await god.openDoor(jan(10));
    for (const f of await god.sheetFields.all()) await f.fill('Тёплый вечер, долгий разговор и чай с мятой');
    await shot(page, '#sheet', 'god-window-filled.png');
  });

  test('the locked-month message (17eeb75)', async ({ page }) => {
    const god = await openStand(page, 15);
    await holdClock(page, standDay(15)); // the toast hides itself after 2.8 s: on a slow phone the shot caught the panel behind it
    await god.clickLockedMonth(2);
    await expect(god.toast).toHaveClass(/\bon\b/);
    await expect(god.toast).toHaveScreenshot('god-toast.png');
  });

  for (const d of [5, 31])
    test(`the letter card on ${d} January`, async ({ page }) => {
      await openStand(page, d);
      await shot(page, '#lCard', `god-letter-card-${d}.png`);
    });

  test('the cards on the side: take it with you, backup, reminder', async ({ page }) => {
    const god = await openStand(page, 5);
    await answerDoor(god, jan(2), 'запись');
    for (const [sel, name] of [['.card:has(#bCopy)', 'god-card-take.png'], ['.card:has(#bBak)', 'god-card-backup.png'], ['.card:has(#bIcs)', 'god-card-reminder.png']] as const)
      await shot(page, sel, name);
  });

  test('the stand panel and the month tabs', async ({ page }) => {
    await openStand(page, 12);
    await shot(page, '#gStand', 'god-panel.png');
    await shot(page, '#mtabs', 'god-month-tabs.png');
  });

  test('the whole page on 31 January with a month of answers', async ({ page }) => {
    const god = await openStand(page, 31);
    for (const d of [1, 2, 3, 7, 10, 14, 21, 28, 31]) await answerDoor(god, jan(d), `запись ${d}`);
    await shot(page, 'page', 'god-page-31.png');
  });

  test('February on the stand', async ({ page }) => {
    await openStandAt(page, '2027-02-10T12:00', { answers: { '2027-01-05': 'январь', '2027-02-03': 'февраль' } });
    await shot(page, '#grid', 'god-grid-february.png');
    await shot(page, 'page', 'god-page-february.png');
  });

  test('the book with three months', async ({ page }) => {
    const god = await openStandAt(page, '2027-03-10T12:00', { answers: { '2027-01-05': 'январь', '2027-02-03': 'февраль', '2027-03-02': 'март' } });
    await god.bookOpen.click();
    await shot(page, '#bsheet', 'god-book-months.png');
  });

  test('2028 with the year switch', async ({ page }) => {
    await openStandAt(page, '2028-01-03T12:00', { answers: { '2027-01-05': 'прошлый год' } });
    await shot(page, 'page', 'god-page-2028.png');
  });
});
