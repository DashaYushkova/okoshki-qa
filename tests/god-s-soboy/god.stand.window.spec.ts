import { test, expect } from '../../src/fixtures/test';
import { readStorage, seedStorage } from '../../src/utils/storage';
import { answerDoor, jan, openStand } from './helpers';

/** A single window: opening, answering, saving, closing and moving between windows. */
test.describe('Год с собой · a window @e2e', () => {
  test.describe('with animations', () => {
    test('opening plays sparks first and shows the sheet after ~0.8 s', async ({ page }) => {
      const god = await openStand(page, 2);
      await god.door(jan(2)).click();
      await expect(god.door(jan(2)).locator('.sp').first()).toBeAttached();
      await expect(god.veil).not.toHaveClass(/\bon\b/);
      await page.clock.runFor(900);
      await expect(god.veil).toHaveClass(/\bon\b/);
    });
  });

  test.describe('with reduced motion', () => {
    test.use({ reducedMotion: 'reduce' });

    test('opens instantly with no sparks', async ({ page }) => {
      const god = await openStand(page, 2);
      await god.door(jan(2)).click();
      await expect(god.veil).toHaveClass(/\bon\b/);
      await expect(god.door(jan(2)).locator('.sp')).toHaveCount(0);
    });

    test('the window is a dialog named after its title, with the date on top', async ({ page }) => {
      const god = await openStand(page, 5);
      await god.openDoor(jan(5));
      const dialog = page.getByRole('dialog');
      await expect(dialog).toBeVisible();
      await expect(dialog.locator('.sh-top span').first()).toHaveText('Вторник, 5 января');
      const title = (await god.sheetTitle.textContent())!.trim();
      expect(title.length).toBeGreaterThan(0);
      await expect(dialog).toHaveAccessibleName(title);
      await expect(god.sheetTitle).toBeFocused();
    });

    test('a fresh window invites to write and saves by itself', async ({ page }) => {
      const god = await openStand(page, 5);
      await god.openDoor(jan(5));
      await expect(god.saveState).toHaveText('Пиши сколько хочется, всё сохраняется само');
      await god.answer('Тихое утро');
      await expect(god.saveState).toHaveText('Сохранено');
    });

    test('opening marks the door as open and counts it', async ({ page }) => {
      const god = await openStand(page, 5);
      await god.openDoor(jan(5));
      await god.closeSheet();
      await expect(god.door(jan(5))).toHaveClass(/\bopen\b/);
      await expect(god.door(jan(5))).not.toHaveClass(/\btoday\b/);
      await expect(god.opened).toHaveText('1');
      await expect(god.answered).toHaveText('0');
    });

    test('an answered door is marked and its label says so', async ({ page }) => {
      const god = await openStand(page, 5);
      await answerDoor(god, jan(5), 'ответ');
      await expect(god.door(jan(5))).toHaveClass(/\bans\b/);
      await expect(god.door(jan(5))).toHaveAttribute('aria-label', /^Вторник, 5 января: .+, есть ответ$/);
      await expect(god.answered).toHaveText('1');
      await expect(god.bars.first()).toHaveAttribute('aria-label', 'Январь: 1 ответ из 31');
    });

    test('a whitespace-only answer does not count', async ({ page }) => {
      const god = await openStand(page, 5);
      await answerDoor(god, jan(5), '    ');
      await expect(god.answered).toHaveText('0');
      await expect(god.door(jan(5))).not.toHaveClass(/\bans\b/);
    });

    test('answers survive a reload', async ({ page }) => {
      const god = await openStand(page, 5);
      await answerDoor(god, jan(5), 'Запомнить это');
      await god.reload();
      await god.openDoor(jan(5));
      await expect(page.locator('#sheet textarea, #sheet input[type=text]').first()).toHaveValue('Запомнить это');
      await expect(god.saveState).toHaveText('Сохранено');
    });

    test('answers are stored on the device under the stand key', async ({ page }) => {
      const god = await openStand(page, 5);
      await answerDoor(god, jan(5), 'локально');
      const st = await readStorage<{ opened: Record<string, number>; ans: Record<string, Record<string, string>>; t: Record<string, number> }>(page, 'god-2027', { stand: true });
      expect(st!.opened[jan(5)]).toBe(1);
      expect(Object.values(st!.ans[jan(5)])).toContain('локально');
      expect(typeof st!.t[jan(5)]).toBe('number');
      expect(await readStorage(page, 'god-2027')).toBeNull(); // the real calendar's key is untouched
    });

    for (const how of ['×', 'Готово', 'Escape', 'backdrop'] as const) {
      test(`closes with ${how} and returns focus to the door`, async ({ page }) => {
        const god = await openStand(page, 5);
        await god.openDoor(jan(5));
        if (how === '×') await god.closeX.click();
        if (how === 'Готово') await god.done.click();
        if (how === 'Escape') await page.keyboard.press('Escape');
        if (how === 'backdrop') await god.veil.click({ position: { x: 5, y: 5 } });
        await expect(god.veil).not.toHaveClass(/\bon\b/);
        await expect(god.door(jan(5))).toBeFocused();
      });
    }

    test('the page behind does not scroll while a window is open', async ({ page }) => {
      const god = await openStand(page, 5);
      await god.openDoor(jan(5));
      expect(await page.evaluate(() => document.body.style.overflow)).toBe('hidden');
      await god.closeSheet();
      expect(await page.evaluate(() => document.body.style.overflow)).toBe('');
    });

    test('clicking an opened door reopens it straight away', async ({ page }) => {
      const god = await openStand(page, 5);
      await god.openDoor(jan(5));
      await god.closeSheet();
      await god.door(jan(5)).click();
      await expect(god.veil).toHaveClass(/\bon\b/);
      await expect(god.opened).toHaveText('1');
    });

    test('opened windows link to each other with ‹ › buttons', async ({ page }) => {
      const god = await openStand(page, 6);
      for (const d of [2, 4, 6]) { await god.openDoor(jan(d)); await god.closeSheet(); }
      await god.openDoor(jan(4));
      const prev = page.locator('#sheet button.nav', { hasText: '‹' });
      const next = page.locator('#sheet button.nav', { hasText: '›' });
      await expect(prev).toHaveText('‹ 2 января');
      await expect(next).toHaveText('6 января ›');
      await next.click();
      await expect(page.locator('#sheet .sh-top span').first()).toHaveText('Среда, 6 января');
      await expect(page.locator('#sheet button.nav', { hasText: '›' })).toHaveCount(0);
    });

    test('an optional (early) window can still be opened', async ({ page }) => {
      const god = await openStand(page, 10);
      await expect(god.door(jan(3))).toHaveClass(/\bearly\b/);
      await god.openDoor(jan(3));
      await expect(page.getByRole('dialog')).toBeVisible();
    });

    test('several windows can be answered in one session', async ({ page }) => {
      const god = await openStand(page, 7);
      for (const d of [1, 2, 3, 4, 5, 6, 7]) await answerDoor(god, jan(d), `день ${d}`);
      await expect(god.opened).toHaveText('7');
      await expect(god.answered).toHaveText('7');
      await expect(god.bars.first()).toHaveAttribute('aria-label', 'Январь: 7 ответов из 31');
      const w = await god.bars.first().locator('i').evaluate((e) => (e as HTMLElement).style.width);
      expect(parseFloat(w)).toBeCloseTo((7 / 31) * 100, 0);
    });

    test('long answers with emoji, quotes and HTML stay plain text', async ({ page }) => {
      const god = await openStand(page, 5);
      const tricky = '<img src=x onerror=alert(1)> "кавычки" & ёжик 🦔\nвторая строка';
      await answerDoor(god, jan(5), tricky);
      await god.reload();
      await god.openDoor(jan(5));
      await expect(page.locator('#sheet textarea, #sheet input[type=text]').first()).toHaveValue(tricky);
      expect(await page.locator('#sheet img').count()).toBe(0);
    });

    test('every field type in a window can be filled', async ({ page }) => {
      const god = await openStand(page, 7);
      for (let d = 1; d <= 7; d++) {
        await god.openDoor(jan(d));
        for (const f of await page.locator('#sheet [data-i]').all()) {
          const type = await f.evaluate((e) => (e as HTMLInputElement).type);
          if (type === 'range') {
            await f.evaluate((e) => { (e as HTMLInputElement).value = '7'; e.dispatchEvent(new Event('input', { bubbles: true })); });
            await expect(f.locator('xpath=following-sibling::output')).toHaveText('7');
          } else await f.fill(`поле ${d}`);
        }
        await god.closeSheet();
      }
      await expect(god.answered).toHaveText('7');
    });
  });
});

/** ‹ › in a window: moving between the windows already opened, back and forth. */
test.describe('Год с собой · moving between windows @e2e', () => {
  test.use({ reducedMotion: 'reduce' });
  const prev = (page: import('@playwright/test').Page) => page.locator('#sheet button.nav', { hasText: '‹' });
  const next = (page: import('@playwright/test').Page) => page.locator('#sheet button.nav', { hasText: '›' });
  const sheetDate = (page: import('@playwright/test').Page) => page.locator('#sheet .sh-top span').first();

  test('a single opened window has neither ‹ nor ›', async ({ page }) => {
    const god = await openStand(page, 5);
    await god.openDoor(jan(5));
    await expect(page.locator('#sheet button.nav')).toHaveCount(0);
  });

  test('the newest opened window has no ›, the oldest no ‹', async ({ page }) => {
    const god = await openStand(page, 6);
    for (const d of [2, 4, 6]) { await god.openDoor(jan(d)); await god.closeSheet(); }
    await god.openDoor(jan(6));
    await expect(next(page)).toHaveCount(0);
    await expect(prev(page)).toHaveText('‹ 4 января');
    await god.closeSheet();
    await god.openDoor(jan(2));
    await expect(prev(page)).toHaveCount(0);
    await expect(next(page)).toHaveText('4 января ›');
  });

  test('today is the end of the road: yesterday leads to today, today leads nowhere new', async ({ page }) => {
    const god = await openStand(page, 4);
    for (const d of [1, 2, 3, 4]) { await god.openDoor(jan(d)); await god.closeSheet(); }
    await god.openDoor(jan(3));
    await expect(next(page)).toHaveText('4 января ›');
    await next(page).click();
    await expect(sheetDate(page)).toHaveText('Понедельник, 4 января');
    await expect(next(page)).toHaveCount(0);
  });

  /**
   * ‹ › lead only to windows already opened (Б-47, Dasha 11 Dec 2026, 12:56: by design — a new window is opened from
   * the calendar, with its sparks): yesterday's window has no › to today's until today's is opened from the grid.
   */
  test('yesterday’s window has no › to today’s until today’s is opened from the calendar (Б-47: by design)', async ({ page }) => {
    const god = await openStand(page, 10);
    for (const d of [8, 9]) { await god.openDoor(jan(d)); await god.closeSheet(); }
    await expect(god.door(jan(10))).not.toHaveClass(/\bopen\b/);
    await god.openDoor(jan(9));
    await expect(prev(page)).toHaveText('‹ 8 января');
    await expect(next(page)).toHaveCount(0);
    await god.closeSheet();
    await god.openDoor(jan(10));
    await god.closeSheet();
    await god.openDoor(jan(9));
    await expect(next(page)).toHaveText('10 января ›');
  });

  test('there and back: ‹ then › returns to the same window, answers stay in both', async ({ page }) => {
    const god = await openStand(page, 6);
    for (const d of [2, 4, 6]) { await god.openDoor(jan(d)); await god.closeSheet(); }
    await god.openDoor(jan(6));
    await god.answer('ответ шестого');
    await prev(page).click();
    await expect(sheetDate(page)).toHaveText('Понедельник, 4 января');
    await god.answer('ответ четвёртого');
    await prev(page).click();
    await expect(sheetDate(page)).toHaveText('Суббота, 2 января');
    await next(page).click();
    await next(page).click();
    await expect(sheetDate(page)).toHaveText('Среда, 6 января');
    await expect(god.page.locator('#sheet textarea[data-i], #sheet input[type=text][data-i]').first()).toHaveValue('ответ шестого');
    await prev(page).click();
    await expect(god.page.locator('#sheet textarea[data-i], #sheet input[type=text][data-i]').first()).toHaveValue('ответ четвёртого');
    await god.closeSheet();
    await expect(god.answered).toHaveText('2');
    const st = await readStorage<{ ans?: Record<string, unknown> }>(page, 'god-2027', { stand: true });
    expect(Object.keys(st?.ans ?? {}).sort()).toEqual([jan(4), jan(6)]);
  });

  test('windows that were never opened are skipped', async ({ page }) => {
    const god = await openStand(page, 9);
    for (const d of [1, 9]) { await god.openDoor(jan(d)); await god.closeSheet(); }
    await god.openDoor(jan(1));
    await expect(next(page)).toHaveText('9 января ›');
  });

  test('moving focuses the new window’s heading, and the buttons work from the keyboard', async ({ page }) => {
    const god = await openStand(page, 4);
    for (const d of [3, 4]) { await god.openDoor(jan(d)); await god.closeSheet(); }
    await god.openDoor(jan(4));
    await prev(page).focus();
    await page.keyboard.press('Enter');
    await expect(sheetDate(page)).toHaveText('Воскресенье, 3 января');
    await expect(page.locator('#sht')).toBeFocused();
    await next(page).focus();
    await page.keyboard.press('Space');
    await expect(sheetDate(page)).toHaveText('Понедельник, 4 января');
  });

  test('in English the buttons carry English dates', async ({ page }) => {
    const god = await openStand(page, 4, { lang: 'en' });
    for (const d of [3, 4]) { await god.openDoor(jan(d)); await god.closeSheet(); }
    await god.openDoor(jan(4));
    await expect(prev(page)).toHaveText(/^‹ (January 3|3 January|Jan 3)$/);
  });

  test('‹ › never lead to a window that is still locked (fixed 8 Dec 2026)', async ({ page }) => {
    // an "opened" mark for a future day can arrive with a backup from another device or after a wrong clock
    await seedStorage(page, { 'god-2027': { opened: { [jan(2)]: 1, [jan(4)]: 1, [jan(20)]: 1 }, ans: {}, t: {}, start: '2027-01-01', letters: {}, lt: {} } }, { stand: true });
    const god = await openStand(page, 5);
    await god.openDoor(jan(4));
    await expect(page.locator(`#sheet button.nav[data-go="${jan(20)}"]`)).toHaveCount(0);
    await expect(page.locator('#sheet button.nav', { hasText: '›' })).toHaveCount(0); // 4 January is the newest reachable one
    await expect(page.locator('#sheet button.nav', { hasText: '‹' })).toHaveText('‹ 2 января');
  });
});
