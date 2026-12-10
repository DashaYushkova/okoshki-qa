import { test, expect } from '../../src/fixtures/test';
import { readStorage } from '../../src/utils/storage';
import { openStand, WEEKDAYS_2027_JAN } from './helpers';

/** The core mechanic: one sheet a day, torn off by pulling it down. */
test.describe('Слово дня · tearing sheets @e2e', () => {
  test.use({ reducedMotion: 'reduce' });

  test('on 1 January a first-time visitor sees the cover', async ({ page }) => {
    const slovo = await openStand(page, 1);
    await expect(slovo.cover).toHaveCount(1);
    await expect(slovo.cover).toHaveAttribute('aria-label', 'Слово дня 2027');
    await expect(slovo.cover.locator('.ck')).toHaveText('отрывной календарь');
    await expect(slovo.cover.locator('.cy')).toHaveText('2027');
    await expect(slovo.cover.locator('.cs')).toHaveText('365 листков, по одному на каждый день');
    await expect(slovo.cover.locator('.cst')).toHaveText('потяни вниз, чтобы начать');
    // site a8741a9 (Dasha, 19:49): the cover says it itself, so the hint under the buttons is empty and unseen
    await expect(slovo.hint).toBeEmpty();
    await expect(slovo.hint).toHaveCSS('opacity', '0');
    await expect(slovo.back).toBeDisabled();
  });

  for (const day of [2, 5, 10, 20, 31]) {
    test(`a first-time visitor on 1/${day} lands right on today’s sheet`, async ({ page }) => {
      const slovo = await openStand(page, day);
      await expect(slovo.cover).toHaveCount(0);
      await expect(slovo.date.locator('.n')).toHaveText(String(day));
      await expect(slovo.date).toContainText('января');
      await expect(slovo.date).toContainText(WEEKDAYS_2027_JAN[(day - 1) % 7]);
      expect(await slovo.topIndex()).toBe(day - 1);
    });
  }

  for (let d = 1; d <= 7; d++) {
    test(`sheet ${d} January 2027 shows ${WEEKDAYS_2027_JAN[d - 1]}`, async ({ page }) => {
      const slovo = await openStand(page, 7, { idx: d - 1 });
      await expect(slovo.date).toHaveText(new RegExp(`^${d}\\s*января\\s*${WEEKDAYS_2027_JAN[d - 1]}$`));
    });
  }

  for (const key of ['ArrowRight', 'Space'] as const) {
    test(`${key} tears the cover off and shows 1 January`, async ({ page }) => {
      const slovo = await openStand(page, 1);
      await slovo.tearByKey(key);
      await expect(slovo.cover).toHaveCount(0);
      await expect(slovo.date.locator('.n')).toHaveText('1');
      expect(await slovo.topIndex()).toBe(0);
    });
  }

  test('pulling the cover down with the pointer tears it off', async ({ page }) => {
    const slovo = await openStand(page, 1);
    await slovo.tearByDrag();
    await expect(slovo.cover).toHaveCount(0);
    expect(await slovo.topIndex()).toBe(0);
  });

  test('a short pull springs back instead of tearing', async ({ page }) => {
    const slovo = await openStand(page, 1);
    await slovo.tearByDrag(15);
    await expect(slovo.cover).toHaveCount(1);
    expect(await slovo.topIndex()).toBe(-1);
  });

  test('a tap nudges the cover; the hint under it stays empty, the cover says it (a8741a9)', async ({ page }) => {
    const slovo = await openStand(page, 1);
    const box = (await slovo.top.boundingBox())!;
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
    await expect(slovo.top).toHaveClass(/\bnudge\b/);
    await expect(slovo.cover.locator('.cst')).toHaveText('потяни вниз, чтобы начать');
    await expect(slovo.hint).toHaveCSS('opacity', '0');
  });

  test('today’s sheet cannot be torn before tomorrow', async ({ page }) => {
    const slovo = await openStand(page, 3);
    await slovo.tearByKey();
    await expect(slovo.top).toHaveClass(/\bnudge\b/);
    await expect(slovo.hint).toHaveText('следующий листок будет завтра');
    expect(await slovo.topIndex()).toBe(2);
  });

  test('pulling today’s sheet springs back with the same message', async ({ page }) => {
    const slovo = await openStand(page, 3);
    await slovo.tearByDrag();
    await expect(slovo.hint).toHaveText('следующий листок будет завтра');
    expect(await slovo.topIndex()).toBe(2);
  });

  test('a new day unlocks the next sheet while the page stays open', async ({ page }) => {
    const slovo = await openStand(page, 3);
    await page.clock.runFor(24 * 3600 * 1000);
    await slovo.tearByKey();
    await expect(slovo.date.locator('.n')).toHaveText('4');
  });

  test('tearing from the cover to today takes exactly one sheet per day', async ({ page }) => {
    const slovo = await openStand(page, 6, { idx: -1 });
    for (let i = 1; i <= 6; i++) {
      await slovo.tearByKey();
      await expect(slovo.date.locator('.n')).toHaveText(String(i));
    }
    await slovo.tearByKey();
    await expect(slovo.hint).toHaveText('следующий листок будет завтра');
    expect(await slovo.topIndex()).toBe(5);
  });

  test('each torn sheet leaves a stub on the binding', async ({ page }) => {
    const slovo = await openStand(page, 4, { idx: -1 });
    await expect(slovo.stubs).toHaveCount(0);
    await slovo.tearByKey();
    await expect(slovo.stubs).toHaveCount(1); // the cover
    await slovo.tearByKey();
    await slovo.tearByKey();
    await expect(slovo.stubs).toHaveCount(3);
  });

  test('the first tear stops the hint from showing again', async ({ page }) => {
    const slovo = await openStand(page, 2, { idx: -1 });
    await slovo.tearByKey();
    expect(await readStorage(page, 'slovo-2027-hinted', { stand: true })).toBe(true);
    await slovo.reload();
    await expect(slovo.hint).toHaveCSS('opacity', '0');
  });

  test('the torn position is remembered after a reload', async ({ page }) => {
    const slovo = await openStand(page, 5, { idx: 1 });
    await slovo.tearByKey();
    await slovo.reload();
    await expect(slovo.date.locator('.n')).toHaveText('3');
  });

  test('a stored position in the future is clamped to today', async ({ page }) => {
    const slovo = await openStand(page, 3, { idx: 200 });
    expect(await slovo.topIndex()).toBe(2);
    await expect(slovo.date.locator('.n')).toHaveText('3');
  });

  test('garbage in storage falls back to today’s sheet', async ({ page }) => {
    const slovo = await openStand(page, 3, { seed: { 'slovo-2027-idx': '"abc"' } });
    await expect(slovo.date.locator('.n')).toHaveText('3');
  });

  test.describe('going back', () => {
    test('the ↩ button puts the previous sheet back', async ({ page }) => {
      const slovo = await openStand(page, 5);
      await slovo.press(slovo.back);
      await expect(slovo.date.locator('.n')).toHaveText('4');
      expect(await slovo.topIndex()).toBe(3);
    });

    test('← does the same from the keyboard', async ({ page }) => {
      const slovo = await openStand(page, 5);
      await page.keyboard.press('ArrowLeft');
      await page.keyboard.press('ArrowLeft');
      await expect(slovo.date.locator('.n')).toHaveText('3');
    });

    test('the cover cannot be put back once the year has started', async ({ page }) => {
      const slovo = await openStand(page, 3);
      for (let i = 0; i < 5; i++) await page.keyboard.press('ArrowLeft');
      expect(await slovo.topIndex()).toBe(0);
      await expect(slovo.back).toBeDisabled();
    });

    test('a sheet put back can be torn again', async ({ page }) => {
      const slovo = await openStand(page, 5);
      await slovo.press(slovo.back);
      await slovo.tearByKey();
      await expect(slovo.date.locator('.n')).toHaveText('5');
    });
  });

  /** Since site e801059 the catch-up line is a button «Сразу к сегодняшнему листку» with a » icon, without a count. */
  test.describe('catching up', () => {
    test('three or more days behind offers to skip to today’s sheet', async ({ page }) => {
      const slovo = await openStand(page, 8, { idx: 2 });
      await expect(slovo.catchUp).toHaveClass(/\bon\b/);
      await expect(slovo.catchUp).toHaveText('Сразу к сегодняшнему листку');
      await expect(slovo.catchUp.locator('svg')).toHaveAttribute('aria-hidden', 'true');
      await expect(slovo.catchUp).toBeVisible();
      // from the keyboard: on a 320×568 screen the stand's own panel covers the button's lower part (П-6)
      await slovo.catchUp.focus();
      await page.keyboard.press('Enter');
      await expect(slovo.date.locator('.n')).toHaveText('8');
      await expect(slovo.catchUp).not.toHaveClass(/\bon\b/);
      await expect(slovo.catchUp).toBeHidden();
    });

    for (const behind of [3, 4, 21])
      test(`${behind} behind: the same words, no count`, async ({ page }) => {
        const slovo = await openStand(page, 25, { idx: 24 - behind });
        await expect(slovo.catchUp).toHaveText('Сразу к сегодняшнему листку');
      });

    test('it sits on screen, 12 px under the share row, over nothing else', async ({ page }) => {
      const slovo = await openStand(page, 8, { idx: 2 });
      const c = (await slovo.catchUp.boundingBox())!, sh = (await page.locator('#shTg').boundingBox())!;
      const vp = page.viewportSize()!;
      expect(c.x).toBeGreaterThanOrEqual(0);
      expect(c.x + c.width).toBeLessThanOrEqual(vp.width);
      expect(c.y + c.height, 'above the bottom of the screen').toBeLessThanOrEqual(vp.height);
      expect(Math.round(c.y - (sh.y + sh.height)), 'gap under the share row').toBeGreaterThanOrEqual(11);
      expect(Math.round(c.y - (sh.y + sh.height)), 'gap under the share row').toBeLessThanOrEqual(13);
    });

    test('two days behind shows no catch-up button', async ({ page }) => {
      const slovo = await openStand(page, 8, { idx: 5 });
      await expect(slovo.catchUp).not.toHaveClass(/\bon\b/);
    });
  });
});
