import { test, expect } from '../../src/fixtures/test';
import type { Page } from '@playwright/test';
import { horizontalOverflow } from '../../src/utils/layout';
import { readStorage } from '../../src/utils/storage';
import { openStand, openStarted, T } from './helpers';

/**
 * Stand 5fc6db4 (Dasha, 16 Dec 2026, 22:02: «Отменить взлёт» cancelled on the first tap): like «Начать рейс заново» and
 * «Убрать весь багаж», the first tap turns the link into a question and only the second one acts. Any other tap or a
 * reload takes the question back; the asking button keeps the focus, so Enter or Space confirms.
 * Production waits for Dasha's yes (subboty.live.spec.ts follows the release).
 */
const untake = (page: Page) => page.locator('#app button[data-act=untakeoff]');
const unland = (page: Page) => page.locator('#app button[data-act=unland]');
type Entry = { t1?: number | null; t2?: number | null };
const first = async (page: Page) => (await readStorage<{ e: Record<string, Entry> }>(page, 'subboty-2027', { stand: true }))?.e?.['0'] ?? {};

test.describe('Офлайн-субботы · cancelling asks first @e2e', () => {
  test('in flight: the first tap on «Отменить взлёт» asks and keeps the flight, the second one cancels', async ({ page }) => {
    const s = await openStarted(page, T.firstSaturday);
    await s.button('Взлёт').click();
    await expect(untake(page)).toHaveText('Отменить взлёт');
    await untake(page).click();
    await expect(untake(page)).toHaveText('Точно отменить взлёт?');
    await expect(untake(page)).toBeFocused();
    await expect(page.locator('#app button[data-act=land]'), 'still in flight').toBeVisible();
    expect((await first(page)).t1, 'the take-off is kept').not.toBeNull();
    await untake(page).click();
    await expect(page.locator('#app button[data-act=takeoff]')).toBeVisible();
    const e = await first(page);
    expect([e.t1 ?? null, e.t2 ?? null]).toEqual([null, null]);
  });

  test('another tap takes the question back: «Посадка» after the first tap lands as usual, and «Вернуться в полёт» reads as usual', async ({ page }) => {
    const s = await openStarted(page, T.firstSaturday);
    await s.button('Взлёт').click();
    await untake(page).click();
    await expect(untake(page)).toHaveText('Точно отменить взлёт?');
    await s.addHours(3);
    await s.button('Посадка').click();
    await expect(unland(page)).toHaveText('Ещё в полёте? Вернуться в полёт');
    const e = await first(page);
    expect(e.t1, 'take-off kept').not.toBeNull();
    expect(e.t2, 'landed').not.toBeNull();
  });

  test('landed: the first tap on «Вернуться в полёт» asks and keeps the landing, the second one returns to the flight (take-off kept)', async ({ page }) => {
    const s = await openStarted(page, T.firstSaturday);
    await s.button('Взлёт').click();
    await s.addHours(3);
    await s.button('Посадка').click();
    await unland(page).click();
    await expect(unland(page)).toHaveText('Точно вернуться в полёт?');
    await expect(unland(page)).toBeFocused();
    expect((await first(page)).t2, 'still landed').not.toBeNull();
    await unland(page).click();
    await expect(page.locator('#app button[data-act=land]')).toBeVisible();
    const e = await first(page);
    expect(e.t1).not.toBeNull();
    expect(e.t2 ?? null).toBeNull();
  });

  test('a reload takes the question back with nothing cancelled; Enter on the asking button confirms', async ({ page }) => {
    const s = await openStarted(page, T.firstSaturday);
    await s.button('Взлёт').click();
    await untake(page).click();
    await expect(untake(page)).toHaveText('Точно отменить взлёт?');
    await s.reload();
    await expect(untake(page)).toHaveText('Отменить взлёт');
    expect((await first(page)).t1).not.toBeNull();
    await untake(page).click();
    await expect(untake(page)).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(page.locator('#app button[data-act=takeoff]')).toBeVisible();
    expect((await first(page)).t1 ?? null).toBeNull();
  });

  test('in English, at 320 px: «Really cancel take-off?» and «Really go back to the flight?» fit with no horizontal scroll', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 700 });
    const s = await openStarted(page, T.firstSaturday, { lang: 'en' });
    await s.button('Take-off').click();
    await expect(untake(page)).toHaveText('Cancel take-off');
    await untake(page).click();
    await expect(untake(page)).toHaveText('Really cancel take-off?');
    expect(await horizontalOverflow(page)).toEqual([]);
    await s.addHours(3);
    await s.button('Landing').click();
    await expect(unland(page)).toHaveText('Still in the air? Back to the flight');
    await unland(page).click();
    await expect(unland(page)).toHaveText('Really go back to the flight?');
    expect(await horizontalOverflow(page)).toEqual([]);
  });
});

test.describe('Офлайн-субботы · the cover’s links have room under the button (adc7354) @ui', () => {
  /** Gaps to the link text: the box gap plus the link's own top padding (8 px). */
  const gaps = (page: Page) => page.evaluate(() => {
    const card = document.querySelector('section.card:has(button[data-act=start])')!;
    const start = card.querySelector('[data-act=start]')!, how = card.querySelector('[data-act=how]')!, sh = card.querySelector('.shr [data-sh]')!;
    const r = (e: Element) => e.getBoundingClientRect(), pad = (e: Element) => parseFloat(getComputedStyle(e).paddingTop);
    const c = r(card);
    return {
      startToHow: r(how).top - r(start).bottom + pad(how),
      howToShare: r(sh).top - r(how).bottom + pad(sh),
      inside: [start, how, sh].every((e) => r(e).left >= c.left - 0.5 && r(e).right <= c.right + 0.5 && r(e).bottom <= c.bottom + 0.5),
    };
  });

  for (const [w, h] of [[390, 844], [1280, 800]] as const)
    for (const lang of ['ru', 'en'] as const)
      test(`${w}×${h}, ${lang.toUpperCase()}: about 20 px from the button to «Как это работает», about 18 px to the share row, all in the card`, async ({ page }) => {
        await page.setViewportSize({ width: w, height: h });
        await openStand(page, T.newYearsEve, { lang });
        const g = await gaps(page);
        expect(Math.abs(g.startToHow - 20), `button → «how»: ${g.startToHow}`).toBeLessThanOrEqual(1);
        expect(Math.abs(g.howToShare - 18), `«how» → share: ${g.howToShare}`).toBeLessThanOrEqual(1);
        expect(g.inside).toBe(true);
      });

  test('320 px: no horizontal scroll; the settings card on the board keeps its rows as they were', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 700 });
    const s = await openStand(page, T.newYearsEve);
    expect(await horizontalOverflow(page)).toEqual([]);
    await s.start();
    await s.tab('Табло').click();
    const set = page.locator('section.card.set');
    for (const row of [set.locator('.row:has([data-act=how])'), set.locator('.row.shr')]) {
      await expect(row).toHaveCount(1);
      expect(await row.evaluate((e) => [(e as HTMLElement).style.marginTop, getComputedStyle(e).marginTop])).toEqual(['', '0px']);
    }
  });
});
