import { test, expect } from '../../src/fixtures/test';
import { axeViolations } from '../../src/utils/a11y';
import { horizontalOverflow, smallTapTargets } from '../../src/utils/layout';
import { answerDoor, jan, openStand, openStandAt } from './helpers';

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
    // the page redraws the book 400 ms after a save; let that happen before opening it (the redraw itself: the Б-26 tests below)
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

  // Б-26 (fixed on the stand 8 Dec 2026, site f3a840a): when the open book is redrawn (another tab saves, or 400 ms
  // after a save in this tab, or a month is chosen), its month buttons are made anew; the focus stays on the same month.
  const focusedMonth = (page: import('@playwright/test').Page) =>
    page.evaluate(() => { const a = document.activeElement as HTMLElement | null; return a?.closest('#bChips') ? a.dataset.m ?? null : a?.id || a?.tagName || null; });

  test('the focus stays on the same month button when another tab saves (fixed 8 Dec 2026, Б-26)', async ({ page, context }) => {
    const god = await openStand(page, 3);
    await answerDoor(god, jan(1), 'ответ');
    await page.clock.runFor(500);
    await god.bookOpen.click();
    await page.locator('#bveil.on').waitFor();
    const chip = page.locator('#bChips button').first();
    const m = await chip.getAttribute('data-m');
    await chip.focus();
    const old = await chip.elementHandle();
    const other = await context.newPage();
    await answerDoor(await openStand(other, 3), jan(2), 'другая вкладка');
    await page.bringToFront();
    // the book was redrawn: the old button is gone, and the focus is on the new button of the same month
    await expect.poll(() => old!.evaluate((b) => b.isConnected)).toBe(false);
    await expect(page.locator('#bveil.on')).toBeVisible();
    await expect.poll(() => focusedMonth(page)).toBe(m);
    expect(await inside(page, '#bsheet')).toBe(true);
  });

  test('…and when the book is redrawn 400 ms after a save in this tab (Б-26)', async ({ page }) => {
    const god = await openStand(page, 3);
    await answerDoor(god, jan(1), 'ответ');
    await god.bookOpen.click(); // before the delayed redraw
    await page.locator('#bveil.on').waitFor();
    const chip = page.locator('#bChips button').first();
    const m = await chip.getAttribute('data-m');
    await chip.focus();
    await page.clock.runFor(500);
    await expect.poll(() => focusedMonth(page)).toBe(m);
  });

  test('Enter on a month button shows that month and keeps the focus on its button (Б-26)', async ({ page }) => {
    const god = await openStandAt(page, '2027-02-10T12:00', { answers: { '2027-01-05': 'январь', '2027-02-03': 'февраль' } });
    await god.bookOpen.click();
    await page.locator('#bveil.on').waitFor();
    const jan1 = page.locator('#bChips button[data-m="1"]');
    await jan1.focus();
    await page.keyboard.press('Enter');
    await expect(page.locator('#bChips button[data-m="1"]')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('#bChips button[data-m="1"]')).toBeFocused();
    await page.keyboard.press('Tab');
    await page.keyboard.press('Enter');
    await expect(page.locator('#bChips button[data-m="2"]')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('#bChips button[data-m="2"]')).toBeFocused();
  });

  test('if the focused month disappears, the focus goes to the chosen month (Б-26)', async ({ page, context }) => {
    const god = await openStandAt(page, '2027-02-10T12:00', { answers: { '2027-01-05': 'январь', '2027-02-03': 'февраль' } });
    await god.bookOpen.click();
    await page.locator('#bveil.on').waitFor();
    await page.locator('#bChips button[data-m="2"]').focus();
    // another tab empties the February answer: the February button is gone
    await answerDoor(await openStandAt(await context.newPage(), '2027-02-10T12:00'), '2027-02-03', '');
    await page.bringToFront();
    await expect(page.locator('#bChips button[data-m="2"]')).toHaveCount(0);
    await expect.poll(() => focusedMonth(page)).toBe('1');
    await expect(page.locator('#bChips button[data-m="1"]')).toHaveAttribute('aria-pressed', 'true');
  });

  // Б-30 (fixed on the stand 9 Dec 2026, site 00ef1fc): when another tab erases the last answer, the open book closes
  // as designed and the focus goes to the note under the disabled «Открыть книгу», not to <body>.
  test('the focus stays on the page when the last answer is erased in another tab (fixed 9 Dec 2026, Б-30)', async ({ page, context }) => {
    const god = await openStandAt(page, '2027-01-10T12:00', { answers: { '2027-01-05': 'январь' } });
    await god.bookOpen.click();
    await page.locator('#bveil.on').waitFor();
    await page.locator('#bChips button[data-m="1"]').focus();
    await answerDoor(await openStandAt(await context.newPage(), '2027-01-10T12:00'), '2027-01-05', '');
    await page.bringToFront();
    await expect(page.locator('#bveil.on')).toHaveCount(0);
    await expect(god.bookOpen).toBeDisabled();
    await expect(page.locator('[inert]')).toHaveCount(0);
    await expect(page.locator('#bNote')).toBeFocused();
    await expect(page.locator('#bNote')).toHaveAttribute('tabindex', '-1');
    // the next Tab moves on through the page, never from <body>
    await page.keyboard.press('Tab');
    expect(await page.evaluate(() => document.activeElement !== document.body && document.activeElement?.tagName)).toMatch(/^(BUTTON|A|INPUT|SELECT|TEXTAREA)$/);
  });

  test('with answers left, closing the book gives the focus back to «Открыть книгу» (Б-30)', async ({ page }) => {
    const god = await openStandAt(page, '2027-01-10T12:00', { answers: { '2027-01-05': 'январь' } });
    await god.bookOpen.click();
    await page.locator('#bveil.on').waitFor();
    await page.keyboard.press('Escape');
    await expect(page.locator('#bveil.on')).toHaveCount(0);
    await expect(god.bookOpen).toBeFocused();
  });
});
