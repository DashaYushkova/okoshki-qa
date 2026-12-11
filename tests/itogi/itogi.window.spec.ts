import { test, expect, expectKnownBug } from '../../src/fixtures/test';
import { ROUTES } from '../../src/data/routes';
import { at } from '../../src/utils/dates';
import { doorStates, openItogi, sheetScrollbars, SPOILER_SAFE } from './helpers';

/**
 * A window up close: focus, the save line, what counts as an answer, what an answer may contain, the ticks,
 * the sparks and the locked-window lines. Spoiler-safe: only window 1 is opened, questions are never read;
 * the tests compare only their own answers, classes, counters and UI messages.
 */
test.use({ ...SPOILER_SAFE, reducedMotion: 'reduce' });
const ANSWER = '#sheet textarea[data-i], #sheet input[type=text][data-i]';
const DAY = at(2026, 12, 8);

test.describe('Итоги · a window @e2e', () => {
  test('opening a window moves the focus to its title', async ({ page }) => {
    const it = await openItogi(page, DAY);
    await it.openDoor(1);
    await expect(page.locator('#sht')).toBeFocused();
  });

  test('a fresh window invites to write; once answered it says «Сохранено», also when opened again', async ({ page }) => {
    const it = await openItogi(page, DAY);
    await it.openDoor(1);
    await expect(it.saveState).not.toBeEmpty();
    await expect(it.saveState).not.toHaveText('Сохранено');
    await page.locator(ANSWER).first().fill('мой ответ');
    await expect(it.saveState).toHaveText('Сохранено');
    await page.keyboard.press('Escape');
    await it.openDoor(1);
    await expect(it.saveState).toHaveText('Сохранено');
  });

  test('an answer of spaces only does not count', async ({ page }) => {
    const it = await openItogi(page, DAY);
    await it.openDoor(1);
    await page.locator(ANSWER).first().fill('   \n  ');
    await page.keyboard.press('Escape');
    await expect(it.answered).toHaveText('0');
    expect((await doorStates(page))[0]).toBe('O');
    await expect(it.bookOpen).toBeDisabled();
  });

  test('an answer with markup and quotes is kept exactly as typed and adds nothing to the page', async ({ page }) => {
    const typed = `<img src=x onerror="window.__x=1"> "кавычки" 'и' & <b>жирный</b>`;
    const it = await openItogi(page, DAY);
    await it.openDoor(1);
    await page.locator(ANSWER).first().fill(typed);
    await page.keyboard.press('Escape');
    await it.reload();
    await it.openDoor(1);
    expect((await page.locator(ANSWER).first().inputValue()) === typed).toBe(true);
    await page.keyboard.press('Escape');
    await it.bookOpen.click();
    expect(await page.locator('#ents .v').evaluateAll((vs, t) => vs.some((v) => v.textContent === t), typed)).toBe(true);
    await expect(page.locator('#sheet img, #ents img, #ents b')).toHaveCount(0);
    expect(await page.evaluate(() => (window as unknown as { __x?: number }).__x)).toBeUndefined();
  });

  test('the ticks above the grid follow the windows: answered, opened, can be opened, locked', async ({ page }) => {
    const it = await openItogi(page, DAY);
    await it.openDoor(1);
    await page.locator(ANSWER).first().fill('ответ');
    await page.keyboard.press('Escape');
    const ticks = await it.ticks.evaluateAll((ts) => ts.map((t) => t.className || '-').join(' '));
    expect(ticks).toBe(['dn', ...Array(7).fill('av'), ...Array(23).fill('-')].join(' '));
  });

  test('a locked window answers with four different playful lines', async ({ page }) => {
    const it = await openItogi(page, DAY);
    const seen = new Set<string>();
    for (const d of [9, 10, 11, 12]) {
      await it.door(d).click();
      await expect(it.toast).toContainText(`Окно ${d} откроется ${d} декабря.`);
      seen.add(((await it.toast.textContent()) ?? '').replace(/^Окно \d+ откроется \d+ декабря\.\s*/, ''));
    }
    expect(seen.size).toBe(4);
  });

  test('known issue: Tab stays inside an open window', async ({ page }) => {
    const it = await openItogi(page, DAY);
    await it.openDoor(1);
    await expect(page.locator('#sheet')).toBeVisible();
    // П-2: the window is aria-modal, but Tab walks on to the page behind the veil (doors, switches, links)
    await expectKnownBug('П-2', async () => {
      for (let i = 0; i < 25; i++) {
        await page.keyboard.press('Tab');
        expect(await page.evaluate(() => !!document.activeElement?.closest('#sheet'))).toBe(true);
      }
    });
  });

  test('known issue: Tab stays inside the open book', async ({ page }) => {
    const it = await openItogi(page, DAY);
    await it.openDoor(1);
    await page.locator(ANSWER).first().fill('ответ');
    await page.keyboard.press('Escape');
    await it.bookOpen.click();
    await expect(page.locator('#bsheet')).toBeVisible();
    // П-2: the book is aria-modal, but Tab walks on to the page behind it
    await expectKnownBug('П-2', async () => {
      for (let i = 0; i < 12; i++) {
        await page.keyboard.press('Tab');
        expect(await page.evaluate(() => !!document.activeElement?.closest('#bsheet'))).toBe(true);
      }
    });
  });
});

/**
 * ‹ › in a window lead only to windows already opened (Б-47, Dasha 11 Dec 2026, 12:56: by design — a new window is
 * opened from the calendar, with its sparks). Checked on 2 December with window 1 (yesterday) and window 2 (today, not
 * opened yet), so only window 1 is opened; the buttons are found by their target, never by text.
 */
test.describe('Итоги · ‹ › lead only to opened windows (Б-47: by design) @e2e', () => {
  for (const [where, path] of [['production', undefined], ['stand', ROUTES.standItogi]] as const)
    test(`${where}: window 1 has no › to window 2 on 2 December while window 2 is not opened`, async ({ page }) => {
      const it = await openItogi(page, at(2026, 12, 2), { path });
      expect(await doorStates(page), 'window 1 can be opened, window 2 is today’s, nothing is opened yet').toMatch(/^ATL{29}$/);
      await it.openDoor(1);
      await expect(page.locator('#sheet')).toBeVisible();
      await expect(page.locator('#sheet button.nav[data-go="2"]')).toHaveCount(0);
      expect(await doorStates(page), 'window 2 stays unopened').toMatch(/^.T/);
    });
});

test.describe('Итоги · opening with motion @e2e', () => {
  test.use({ reducedMotion: 'no-preference' });

  test('sparks fly from the window, then the window opens', async ({ page }) => {
    const it = await openItogi(page, DAY);
    await it.door(1).click();
    await expect(it.door(1).locator('.sp')).toHaveCount(16);
    await expect(it.veil).not.toHaveClass(/\bon\b/); // the sheet waits for the sparks
    await expect(it.veil).toHaveClass(/\bon\b/, { timeout: 3_000 });
    await expect(it.door(1).locator('.sp')).toHaveCount(0, { timeout: 3_000 });
  });
});

test.describe('Итоги · opening with reduced motion @e2e', () => {
  test('no sparks, and the window opens at once', async ({ page }) => {
    const it = await openItogi(page, DAY);
    await it.door(1).click();
    await expect(it.veil).toHaveClass(/\bon\b/, { timeout: 300 });
    await expect(it.door(1).locator('.sp')).toHaveCount(0);
  });
});

// site c376e81, production since 75e1982 (cache itogi-v21): soft light scrollbars in the window on a computer with a
// mouse; phones and tablets keep the system ones. Styles only, never the window's text.
test.describe('Итоги · window scrollbars @ui', () => {
  test('the open window has soft light scrollbars with a mouse, and keeps the system ones on touch', async ({ page }, testInfo) => {
    const it = await openItogi(page, DAY);
    await it.openDoor(1);
    await expect(page.locator('#veil.on')).toHaveCount(1);
    const { fine, schemes, thumb } = await sheetScrollbars(page);
    expect(schemes.length).toBeGreaterThan(0);
    if (fine) expect(new Set(schemes), testInfo.project.name).toEqual(new Set(['light']));
    else expect(schemes, testInfo.project.name).not.toContain('light');
    expect(thumb).toEqual(['8px']);
  });
});
