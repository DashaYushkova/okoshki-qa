import { test, expect } from '../../src/fixtures/test';
import { mondayIndex, RU_MONTHS } from '../../src/utils/dates';
import { jan, openStand, openStandAt } from './helpers';

/** The month grid: which windows are open, locked, optional or today, for every day of the stand. */
test.describe('Год с собой · month grid @e2e', () => {
  test.use({ reducedMotion: 'reduce' });

  for (let day = 1; day <= 31; day++) {
    test(`on 1/${day}/2027 exactly ${day} window(s) can be opened`, async ({ page }) => {
      const god = await openStand(page, day);
      await expect(god.doors.and(page.locator('.lock'))).toHaveCount(31 - day);
      await expect(god.door(jan(day))).toHaveClass(/\btoday\b/);
      await expect(god.door(jan(day))).toHaveClass(/\bavail\b/);
      await expect(god.door(jan(day))).toHaveAttribute('aria-label', `Открыть окно ${day} января`);
      if (day < 31) await expect(god.door(jan(day + 1))).toHaveAttribute('aria-label', `Окно ${day + 1} января, пока заперто`);
    });
  }

  test('windows before your first visit are optional, not missed', async ({ page }) => {
    const god = await openStand(page, 10);
    await expect(god.doors.and(page.locator('.early'))).toHaveCount(9);
    await expect(page.locator('#lgEarly')).toBeVisible();
    await expect(page.locator('#lgEarly')).toContainText('До твоего старта, по желанию');
  });

  test('the first visit date is remembered as the personal start', async ({ page }) => {
    const god = await openStand(page, 4);
    const st = await page.evaluate(() => JSON.parse((localStorage as unknown as Record<string, string>)['test:god-2027']));
    expect(st.start).toBe('2027-01-04');
    await expect(god.door(jan(3))).toHaveClass(/\bearly\b/);
  });

  test('on 1 January nothing is "early" and the legend hides that state', async ({ page }) => {
    const god = await openStand(page, 1);
    await expect(god.doors.and(page.locator('.early'))).toHaveCount(0);
    await expect(page.locator('#lgEarly')).toBeHidden();
  });

  test('1 January 2027 is a Friday: the grid starts in the 5th column', async ({ page }) => {
    const god = await openStand(page, 1);
    expect(mondayIndex(2027, 1, 1)).toBe(4);
    await expect(god.door(jan(1))).toHaveAttribute('style', /grid-column:\s*5;\s*grid-row:\s*1/);
    await expect(god.door(jan(31))).toHaveAttribute('style', /grid-column:\s*7;\s*grid-row:\s*5/);
  });

  test('weekday header runs Monday to Sunday', async ({ page }) => {
    const god = await openStand(page, 1);
    await expect(god.weekdays).toHaveText(['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс']);
  });

  test('door numbers match their dates', async ({ page }) => {
    const god = await openStand(page, 1);
    // the number inside is drawn from data-n (CSS), the one on the closed leaf is text
    const inner = await god.doors.locator('.in b').evaluateAll((bs) => bs.map((b) => b.getAttribute('data-n')));
    const leaf = await god.doors.locator('.leaf .tag').allTextContents();
    const days = Array.from({ length: 31 }, (_, i) => String(i + 1));
    expect(inner).toEqual(days);
    expect(leaf).toEqual(days);
  });

  test('a locked window shakes and says when it opens', async ({ page }) => {
    const god = await openStand(page, 5);
    await god.door(jan(9)).click();
    await expect(god.door(jan(9))).toHaveClass(/\bshake\b/);
    await expect(god.toast).toHaveClass(/\bon\b/);
    await expect(god.toast).toContainText('Окно откроется 9 января.');
    await expect(god.veil).not.toHaveClass(/\bon\b/);
    await expect(god.opened).toHaveText('0');
  });

  test('locked-window messages rotate between four playful lines', async ({ page }) => {
    const god = await openStand(page, 1);
    const seen = new Set<string>();
    for (const d of [6, 7, 8, 9]) {
      await god.door(jan(d)).click();
      // short words and numbers are glued with no-break spaces (Б-20): compare with ordinary spaces
      seen.add((await god.toast.textContent())!.replace(/\s+/g, ' ').replace(/^Окно откроется \d+ января\. /, ''));
    }
    expect([...seen].sort()).toEqual(['Всему своё время.', 'Заперто. Но очень ждёт тебя.', 'Пока подглядывать нельзя.', 'Терпение, это окно ещё спит.'].sort());
  });

  test('the toast disappears by itself', async ({ page }) => {
    const god = await openStand(page, 1);
    await god.door(jan(20)).click();
    await expect(god.toast).toHaveClass(/\bon\b/);
    await page.clock.runFor(3000);
    await expect(god.toast).not.toHaveClass(/\bon\b/);
  });

  test('only January can be viewed: later months are locked tabs', async ({ page }) => {
    const god = await openStand(page, 15);
    await expect(god.monthTabs).toHaveText(['Янв', 'Фев', 'Мар', 'Апр', 'Май', 'Июн', 'Июл', 'Авг', 'Сен', 'Окт', 'Ноя', 'Дек']);
    await expect(god.monthTab(1)).toHaveAttribute('aria-current', 'true');
    await expect(god.monthTab(1)).toHaveClass(/\bnow\b/);
    for (let m = 2; m <= 12; m++) {
      await expect(god.monthTab(m)).toHaveAttribute('aria-disabled', 'true');
      await expect(god.monthTab(m)).not.toHaveAttribute('aria-label', /./);
      await expect(god.monthTab(m)).toHaveAttribute('title', RU_MONTHS[m - 1]);
      await expect(god.monthTab(m)).toHaveAccessibleName(new RegExp(`^${['Янв', 'Фев', 'Мар', 'Апр', 'Май', 'Июн', 'Июл', 'Авг', 'Сен', 'Окт', 'Ноя', 'Дек'][m - 1]}`));
    }
  });

  test('a locked month says when it opens and keeps January on screen', async ({ page }) => {
    const god = await openStand(page, 15);
    await god.clickLockedMonth(3);
    await expect(god.monthTab(3)).toHaveClass(/\bshake\b/);
    await expect(god.toast).toContainText('Март откроется 1 марта.');
    await expect(god.monthName).toHaveText('Январь');
  });

  test('month arrows are disabled at the edges of what is viewable', async ({ page }) => {
    const god = await openStand(page, 15);
    await expect(god.prev).toBeDisabled();
    await expect(god.next).toBeDisabled();
  });

  test('the progress bars show one bar per month with an accessible label', async ({ page }) => {
    const god = await openStand(page, 2);
    await expect(god.bars).toHaveCount(12);
    await expect(god.bars.first()).toHaveAttribute('aria-label', 'Январь: 0 ответов из 31');
    await expect(god.bars.nth(1)).toHaveAttribute('aria-disabled', 'true');
  });

  test('the month theme is shown once the month has started', async ({ page }) => {
    const god = await openStand(page, 1);
    expect((await god.monthTheme.textContent())!.trim().length).toBeGreaterThan(0);
    await expect(page.locator('#mIntro')).toBeVisible();
  });

  test('the stand stops at 31 January', async ({ page }) => {
    await page.clock.install({ time: new Date('2027-01-20T12:00:00+04:00') }); // would be 14 February
    const { GodPage } = await import('../../src/pages/GodPage');
    const god = new GodPage(page, '/test/god-s-soboy/');
    await god.open();
    await expect(god.door(jan(31))).toHaveClass(/\btoday\b/);
    await expect(god.doors.and(page.locator('.lock'))).toHaveCount(0);
  });

  test('a new day unlocks the next window without a manual reload', async ({ page }) => {
    const god = await openStand(page, 6, { hour: 23 });
    await expect(god.door(jan(7))).toHaveClass(/\block\b/);
    await page.clock.runFor(61 * 60 * 1000);
    await page.waitForLoadState('load');
    await expect(god.door(jan(7))).toHaveClass(/\btoday\b/);
  });

  test('the midnight reload waits until an open window is closed', async ({ page }) => {
    const god = await openStand(page, 6, { hour: 23 });
    await god.openDoor(jan(6));
    await god.answer('пишу перед полуночью');
    await page.clock.runFor(61 * 60 * 1000);
    await expect(page.getByRole('dialog')).toBeVisible();
    await expect(god.page.locator('#sheet textarea').first()).toHaveValue('пишу перед полуночью');
    await god.done.click();
    await page.waitForLoadState('load');
    await expect(god.door(jan(7))).toHaveClass(/\btoday\b/);
  });

  // each month draws its own night scene behind the doors (an SVG made on the page, cached per month and size)
  test('each month has its own background scene, redrawn for a new screen size', async ({ page }) => {
    const god = await openStandAt(page, '2027-03-10T12:00');
    const scene = () => god.grid.evaluate((g) => getComputedStyle(g).getPropertyValue('--scene').trim());
    await expect.poll(scene).toMatch(/^url\("?(data:image\/svg\+xml|blob:)/);
    const march = await scene();
    await god.monthTabs.first().click();
    await expect.poll(scene).not.toBe(march);
    const january = await scene();
    await god.monthTabs.nth(2).click();
    await expect.poll(scene).toBe(march); // cached: the same scene again
    // a clearly different screen: a phone turns into a laptop and the other way round
    const wide = page.viewportSize()!.width >= 700;
    await page.setViewportSize(wide ? { width: 360, height: 780 } : { width: 1280, height: 900 });
    await expect.poll(scene).not.toBe(march);
    expect(january).not.toBe(march);
  });
});
