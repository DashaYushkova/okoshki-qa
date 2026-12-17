import { test, expect } from '../../src/fixtures/test';
import type { Page } from '@playwright/test';
import { at } from '../../src/utils/dates';
import { horizontalOverflow } from '../../src/utils/layout';
import { seedStorage } from '../../src/utils/storage';
import { openStand, openStarted, standHours } from './helpers';

/**
 * «Реальное время» on the «Офлайн-субботы» stand panel (stand 6175620, reworked in e0d4f3a; Dasha, 16 Dec 2026, 16:44):
 * pressed, the page runs on the device clock as on the site and the panel buttons move only the date — the time of day
 * stays the device's own, «+3 часа» is off. The default still clock (31 December, 20:00 + the panel's hours) is unchanged.
 * The device clock is page.clock (16 December 2026, 16:44:20 in Tbilisi), so the seconds are known.
 */
const DEVICE = new Date(at(2026, 12, 16, 16, 44).getTime() + 20_000);
const live = (page: Page) => page.locator('#tLive');
const now = (page: Page) => page.locator('#sbxNow');
/** The panel line in live mode: «реальное время» or «сдвиг +N дн», then the date and HH:MM:SS (no-break spaces inside). */
const liveLine = (head: string, date: string, hm: string) =>
  new RegExp(`^${head.replace(/ /g, '\\s').replace('+', '\\+')}\\s·\\s${date.replace(/ /g, '\\s')}\\s·\\s${hm}:\\d\\d$`);

test.describe('Офлайн-субботы · stand panel «Реальное время» @e2e', () => {
  test.beforeEach(async ({ page }) => {
    await page.clock.install({ time: DEVICE });
  });

  test('by default the still stand clock, as before: the button not pressed, «+3 часа» on, no seconds', async ({ page }) => {
    const s = await openStand(page, 0);
    await expect(live(page)).toHaveText('Реальное время');
    await expect(live(page)).toHaveAttribute('aria-pressed', 'false');
    await expect(s.plus3h).toBeEnabled();
    await expect(now(page)).toHaveText('Чт, 31 декабря 2026 · 20:00');
    await s.pressStand(s.plus3h);
    await expect(now(page)).toHaveText('Чт, 31 декабря 2026 · 23:00');
    await page.clock.runFor(5_000);
    await expect(now(page), 'the still clock does not run').toHaveText('Чт, 31 декабря 2026 · 23:00');
  });

  test('pressed: the device clock with seconds that tick, «+3 часа» off; pressed again: the still clock where it was left', async ({ page }) => {
    const s = await openStand(page, 0);
    await s.pressStand(s.plus3h);
    await s.pressStand(live(page));
    await expect(live(page)).toHaveAttribute('aria-pressed', 'true');
    await expect(s.plus3h).toBeDisabled();
    await expect(now(page)).toHaveText(liveLine('реальное время', 'Ср, 16 декабря 2026', '16:44'));
    const first = await now(page).textContent();
    await page.clock.runFor(2_000);
    await expect(now(page), 'the seconds move').not.toHaveText(first ?? '');
    await s.pressStand(live(page));
    await expect(live(page)).toHaveAttribute('aria-pressed', 'false');
    await expect(s.plus3h).toBeEnabled();
    await expect(now(page)).toHaveText('Чт, 31 декабря 2026 · 23:00');
  });

  // since Б-65 (3276734, 17 Dec 2026) the first flight opens on Saturday 2 January too: no Friday stop any more
  test('«Суббота →» goes to the boarding days at the device’s time of day: Sat 2 January (+17 дн), then Sat 9 January (+24 дн)', async ({ page }) => {
    const s = await openStand(page, 0);
    await s.pressStand(live(page));
    await s.pressStand(s.toSaturday);
    await expect(now(page)).toHaveText(liveLine('сдвиг +17 дн', 'Сб, 2 января 2027', '16:44'));
    await s.pressStand(s.toSaturday);
    await expect(now(page)).toHaveText(liveLine('сдвиг +24 дн', 'Сб, 9 января 2027', '16:44'));
  });

  test('«+1 день» moves the date only; «Пример» lands on Sat 20 February at the device’s time', async ({ page }) => {
    const s = await openStand(page, 0);
    await s.pressStand(live(page));
    await s.pressStand(s.plusDay);
    await expect(now(page)).toHaveText(liveLine('сдвиг +1 дн', 'Чт, 17 декабря 2026', '16:44'));
    await s.pressStand(s.demo);
    await expect(now(page)).toHaveText(liveLine('сдвиг +66 дн', 'Сб, 20 февраля 2027', '16:44'));
  });

  test('on Saturday 2 January the in-flight counter runs with the device clock: 0 ч 01 мин, 1 ч 00 мин, 2 ч 15 мин', async ({ page }) => {
    const s = await openStarted(page, 0);
    await s.pressStand(live(page));
    await s.pressStand(s.toSaturday);
    await expect(now(page)).toHaveText(liveLine('сдвиг +17 дн', 'Сб, 2 января 2027', '16:44'));
    await s.button('Взлёт').click();
    await expect(s.passTime('Взлёт: 16:44')).toBeVisible();
    await page.clock.runFor(60_000);
    await expect(s.app).toContainText('В полёте 0 ч 01 мин');
    await page.clock.runFor(59 * 60_000);
    await expect(s.app).toContainText('В полёте 1 ч 00 мин');
    await page.clock.runFor(75 * 60_000);
    await expect(s.app).toContainText('В полёте 2 ч 15 мин');
    await expect(now(page)).toHaveText(liveLine('сдвиг +17 дн', 'Сб, 2 января 2027', '18:59'));
  });

  test('«Сначала» returns to the real moment with a fresh calendar; a reload keeps the live mode and the date shift', async ({ page }) => {
    const s = await openStarted(page, 0);
    await s.pressStand(live(page));
    await s.pressStand(s.toSaturday);
    await page.reload({ waitUntil: 'load' });
    await expect(live(page)).toHaveAttribute('aria-pressed', 'true');
    await expect(s.plus3h).toBeDisabled();
    await expect(now(page)).toHaveText(liveLine('сдвиг +17 дн', 'Сб, 2 января 2027', '16:44'));
    await s.pressStand(s.reset);
    await expect(now(page)).toHaveText(liveLine('реальное время', 'Ср, 16 декабря 2026', '16:44'));
    await expect(live(page), 'still live after «Сначала»').toHaveAttribute('aria-pressed', 'true');
    await expect(s.button(/Получить посадочный талон/), 'a fresh calendar').toBeVisible();
  });

  test('a shift kept with hours (15 дн 17 ч 15 мин, from the first version) opens on the same date at the device’s time', async ({ page }) => {
    await seedStorage(page, { 'subboty-stand-live': String(((15 * 24 + 17) * 60 + 15) * 60_000) }, { stand: true });
    await openStand(page, 0);
    await expect(live(page)).toHaveAttribute('aria-pressed', 'true');
    // 16 Dec 16:44 + 15 d 17 h 15 min = 1 Jan 9:59 → 1 January at 16:44
    await expect(now(page)).toHaveText(liveLine('сдвиг +16 дн', 'Пт, 1 января 2027', '16:44'));
  });

  test('the panel fits at 360 px with no horizontal scroll, in both modes', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 740 });
    const s = await openStand(page, standHours(1, 2, 10));
    await expect(now(page)).toHaveText('Сб, 2 января 2027 · 10:00');
    await expect(live(page)).toBeInViewport();
    expect(await horizontalOverflow(page), 'still').toEqual([]);
    await s.pressStand(live(page));
    await expect(now(page)).toHaveText(liveLine('реальное время', 'Ср, 16 декабря 2026', '16:44'));
    expect(await horizontalOverflow(page), 'live').toEqual([]);
  });
});
