import { test, expect, expectKnownBug } from '../../src/fixtures/test';
import { axeViolations } from '../../src/utils/a11y';
import { horizontalOverflow, smallTapTargets } from '../../src/utils/layout';
import { answerDoor, jan, openStand } from './helpers';

test.describe('Год с собой · accessibility and layout @a11y', () => {
  test.use({ reducedMotion: 'reduce' });

  test('calendar view has no serious WCAG violations', async ({ page }, testInfo) => {
    await openStand(page, 5);
    expect(await axeViolations(page, testInfo, { known: 'god' })).toEqual([]);
  });

  test('an open window has no serious WCAG violations', async ({ page }, testInfo) => {
    const god = await openStand(page, 5);
    await god.openDoor(jan(5));
    expect(await axeViolations(page, testInfo, { include: '#sheet', known: 'god' })).toEqual([]);
  });

  test('the book has no serious WCAG violations', async ({ page }, testInfo) => {
    const god = await openStand(page, 5);
    await answerDoor(god, jan(5), 'x');
    await god.bookOpen.click();
    expect(await axeViolations(page, testInfo, { include: '#bsheet', known: 'god' })).toEqual([]);
  });

  test('English page has no serious WCAG violations', async ({ page }, testInfo) => {
    await openStand(page, 5, { lang: 'en' });
    expect(await axeViolations(page, testInfo, { known: 'god' })).toEqual([]);
  });

  test('every door is a button with a spoken label', async ({ page }) => {
    const god = await openStand(page, 5);
    const labels = await god.doors.evaluateAll((ds) => ds.map((d) => `${d.tagName}|${d.getAttribute('type')}|${d.getAttribute('aria-label')}`));
    for (const l of labels) expect(l).toMatch(/^BUTTON\|button\|.+/);
  });

  test('progress is announced politely to screen readers', async ({ page }) => {
    await openStand(page, 5);
    await expect(page.locator('.prog')).toHaveAttribute('aria-live', 'polite');
    for (const id of ['#bMsg', '#kMsg', '#rMsg', '#lMsg']) await expect(page.locator(id)).toHaveAttribute('role', 'status');
  });

  test('form fields in a window have labels', async ({ page }) => {
    const god = await openStand(page, 7);
    for (let d = 1; d <= 7; d++) {
      await god.openDoor(jan(d));
      const unlabelled = await page.$$eval('#sheet [data-i]', (fs) => fs.filter((f) => !(f as HTMLInputElement).labels?.length).length);
      expect(unlabelled, `window ${d}`).toBe(0);
      await god.closeSheet();
    }
  });

  test('a window can be opened and answered with the keyboard only', async ({ page, browserName }) => {
    test.skip(browserName === 'webkit', 'Safari moves focus with Tab only between text fields unless "Press Tab to highlight each item" is on');
    const god = await openStand(page, 5);
    await god.door(jan(5)).focus();
    await page.keyboard.press('Enter');
    await expect(god.veil).toHaveClass(/\bon\b/);
    await page.keyboard.press('Tab');
    await page.keyboard.press('Tab');
    await page.keyboard.type('с клавиатуры');
    await page.keyboard.press('Escape');
    await expect(god.answered).toHaveText('1');
  });

  test('nothing overflows horizontally in the calendar, window and book', async ({ page }) => {
    const god = await openStand(page, 5);
    expect(await horizontalOverflow(page)).toEqual([]);
    await answerDoor(god, jan(5), 'x');
    await god.openDoor(jan(5));
    expect(await horizontalOverflow(page)).toEqual([]);
    await god.closeSheet();
    await god.bookOpen.click();
    expect(await horizontalOverflow(page)).toEqual([]);
  });

  test('controls are big enough to tap', async ({ page }) => {
    await openStand(page, 5);
    // The thin month progress bars are exempt (WCAG 2.5.8 "equivalent"): the month tabs do the same job at full size.
    const small = (await smallTapTargets(page, '.wrap')).filter((t) => !/ответ(ов|а)? из \d+/.test(t));
    expect(small).toEqual([]);
  });

  test('visible text is part of every button name: RU/EN, month tabs and day doors (WCAG 2.5.3)', async ({ page }, testInfo) => {
    await openStand(page, 5);
    expect(await axeViolations(page, testInfo, { only: ['label-content-name-mismatch'] })).toEqual([]);
    for (const l of ['RU', 'EN']) await expect(page.getByRole('button', { name: new RegExp(`^${l}\\b`) }).first()).toBeVisible();
  });

  test('every day door is named with the number it shows (fixed 7 Dec 2026)', async ({ page }) => {
    const god = await openStand(page, 5);
    const names = await god.doors.evaluateAll((ds) => ds.map((d) => [(d as HTMLElement).innerText.trim(), d.getAttribute('aria-label') ?? (d as HTMLElement).innerText.trim()]));
    expect(names).toHaveLength(31);
    for (const [visible, name] of names) expect(new RegExp(`(^|\\D)${visible}(\\D|$)`).test(name), `${visible} → ${name}`).toBe(true);
  });

  test('the grid keeps 7 equal columns on every screen', async ({ page }) => {
    const god = await openStand(page, 5);
    const widths = await god.doors.evaluateAll((ds) => ds.slice(0, 7).map((d) => Math.round(d.getBoundingClientRect().width)));
    expect(Math.max(...widths) - Math.min(...widths)).toBeLessThanOrEqual(1);
    const grid = (await god.grid.boundingBox())!;
    expect(grid.width).toBeLessThanOrEqual(page.viewportSize()!.width);
  });
});

test.describe('Год с собой · keyboard focus in dialogs (fixed 8 Dec 2026, Б-17) @a11y', () => {
  test.use({ reducedMotion: 'reduce' });
  const inside = (page: import('@playwright/test').Page, sel: string) => page.evaluate((s) => !!document.activeElement?.closest(s), sel);

  test('Tab and Shift+Tab stay inside an open window, and the page behind it is inert', async ({ page }) => {
    const god = await openStand(page, 3);
    await god.door(jan(1)).click();
    await page.locator('#veil.on').waitFor();
    for (const key of ['Tab', 'Shift+Tab'])
      for (let i = 0; i < 20; i++) {
        await page.keyboard.press(key);
        expect(await inside(page, '#sheet'), `${key} ×${i + 1}`).toBe(true);
      }
    expect(await page.evaluate(() => ['#gStand', '#grid'].map((s) => !!document.querySelector(s)?.closest('[inert]')))).toEqual([true, true]);
  });

  test('closing the window gives the focus back to its door and wakes the page up', async ({ page }) => {
    const god = await openStand(page, 3);
    await god.door(jan(1)).click();
    await page.locator('#veil.on').waitFor();
    await page.keyboard.press('Escape');
    await expect(god.door(jan(1))).toBeFocused();
    await expect(page.locator('[inert]')).toHaveCount(0);
  });

  test('Tab and Shift+Tab stay inside the open book; closing it returns to «Открыть книгу»', async ({ page }) => {
    const god = await openStand(page, 3);
    await answerDoor(god, jan(1), 'ответ');
    // the page redraws the book 400 ms after a save; let that happen before opening it (the redraw itself: Б-26 below)
    await page.clock.runFor(500);
    await god.bookOpen.click();
    await page.locator('#bveil.on').waitFor();
    for (const key of ['Tab', 'Shift+Tab'])
      for (let i = 0; i < 20; i++) {
        await page.keyboard.press(key);
        expect(await inside(page, '#bsheet'), `${key} ×${i + 1}`).toBe(true);
      }
    await page.keyboard.press('Escape');
    await expect(god.bookOpen).toBeFocused();
    await expect(page.locator('[inert]')).toHaveCount(0);
  });

  // Б-26 (8 Dec 2026): when the open book is redrawn (another tab saves, or 400 ms after a save), its month buttons
  // are made anew and the keyboard focus on one of them drops to <body>.
  test('known issue: the focus stays in the open book when another tab saves (Б-26)', async ({ page, context }) => {
    const god = await openStand(page, 3);
    await answerDoor(god, jan(1), 'ответ');
    await page.clock.runFor(500);
    await god.bookOpen.click();
    await page.locator('#bveil.on').waitFor();
    await page.locator('#bChips button').first().focus();
    const other = await context.newPage();
    await answerDoor(await openStand(other, 3), jan(2), 'другая вкладка');
    await page.bringToFront();
    await expect.poll(() => page.locator('#bChips button').count()).toBeGreaterThan(0);
    await page.waitForTimeout(300);
    await expect(page.locator('#bveil.on')).toBeVisible();
    // Б-26: redrawing the book replaces the month buttons and the focus falls to <body>
    await expectKnownBug('Б-26', () => { return inside(page, '#bsheet').then((x) => expect(x).toBe(true)); });
  });
});
