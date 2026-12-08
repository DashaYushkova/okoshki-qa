import { test, expect } from '../../src/fixtures/test';
import { axeViolations } from '../../src/utils/a11y';
import { horizontalOverflow, settle, smallTapTargets } from '../../src/utils/layout';
import { openStand } from './helpers';

test.describe('Слово дня · accessibility and layout @a11y @ui', () => {
  test.use({ reducedMotion: 'reduce' });

  test('a sheet has no serious WCAG violations', async ({ page }, testInfo) => {
    await openStand(page, 5);
    expect(await axeViolations(page, testInfo, { known: 'slovo' })).toEqual([]);
  });

  test('the favourites sheet has no serious WCAG violations', async ({ page }, testInfo) => {
    const slovo = await openStand(page, 9, { seed: { 'slovo-2027-fav': [1, 3] } });
    await slovo.press(slovo.favs);
    expect(await axeViolations(page, testInfo, { include: '#sheet', known: 'slovo' })).toEqual([]);
  });

  for (const theme of ['neon', 'glass'] as const) {
    test(`${theme} style keeps text readable (no contrast violations)`, async ({ page }, testInfo) => {
      await openStand(page, 5, { seed: { 'slovo-theme': JSON.stringify(theme) } });
      expect(await axeViolations(page, testInfo, { known: 'slovo' })).toEqual([]);
    });
  }

  test('the page is no wider than the phone, hint included (fixed 7 Dec 2026)', async ({ page }) => {
    await openStand(page, 5);
    await expect(page.locator('#hint')).toBeVisible();
    const hint = (await page.locator('#hint').boundingBox())!;
    expect(hint.x).toBeGreaterThanOrEqual(0);
    expect(hint.x + hint.width).toBeLessThanOrEqual(page.viewportSize()!.width + 0.5);
    await settle(page);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(page.viewportSize()!.width);
  });

  test('the language switch is fully on screen', async ({ page }) => {
    const slovo = await openStand(page, 5);
    // Compare with the device screen, not the layout viewport (a too-wide page stretches the latter).
    const screen = page.viewportSize()!.width;
    for (const l of ['ru', 'en'] as const) {
      const b = (await slovo.langButton(l).boundingBox())!;
      expect(b.x, `${l} button left edge`).toBeGreaterThanOrEqual(0);
      expect(b.x + b.width, `${l} button right edge`).toBeLessThanOrEqual(screen);
    }
  });

  test('all toolbar buttons have names', async ({ page }) => {
    await openStand(page, 5);
    for (const name of ['Вернуть листок', 'Избранное', 'Звук', 'Стиль']) await expect(page.getByRole('button', { name, exact: true })).toBeVisible();
  });

  test('the whole calendar fits the screen without scrolling', async ({ page }) => {
    const slovo = await openStand(page, 5);
    await settle(page);
    expect(await horizontalOverflow(page)).toEqual([]);
    const cal = (await slovo.cal.boundingBox())!;
    const vp = page.viewportSize()!;
    expect(cal.x).toBeGreaterThanOrEqual(0);
    expect(cal.x + cal.width).toBeLessThanOrEqual(vp.width + 0.5);
    for (const id of ['#back', '#favs', '#snd', '#thm']) {
      const b = (await page.locator(id).boundingBox())!;
      expect(b.y + b.height, `${id} is on screen`).toBeLessThanOrEqual(vp.height + 0.5);
    }
  });

  test('the key word always fits inside its sheet', async ({ page }) => {
    test.slow(); // 30 sheets put back one by one
    const slovo = await openStand(page, 31);
    for (let i = 0; i < 31; i++) {
      const fits = await slovo.top.evaluate((el) => {
        const k = el.querySelector('.key') as HTMLElement | null;
        return !k || k.scrollWidth <= el.clientWidth;
      });
      expect(fits, `sheet ${31 - i}`).toBe(true);
      if (i < 30) await slovo.press(slovo.back);
    }
  });

  test('controls are big enough to tap', async ({ page }) => {
    await openStand(page, 5);
    expect(await smallTapTargets(page, 'body')).toEqual([]);
  });

  test('the page itself never scrolls on touch devices (the pad is dragged instead)', async ({ page }) => {
    await openStand(page, 5);
    const scroll = await page.evaluate(() => document.documentElement.scrollHeight - innerHeight);
    expect(scroll).toBeLessThanOrEqual(1);
  });
});

test.describe('Слово дня · keyboard focus in dialogs (fixed 8 Dec 2026, Б-17) @a11y', () => {
  test.use({ reducedMotion: 'reduce' });
  type Page = import('@playwright/test').Page;
  const inside = (page: Page, sel: string) => page.evaluate((s) => !!document.activeElement?.closest(s), sel);
  async function staysInside(page: Page, sel: string) {
    for (const key of ['Tab', 'Shift+Tab'])
      for (let i = 0; i < 12; i++) {
        await page.keyboard.press(key);
        expect(await inside(page, sel), `${key} ×${i + 1}`).toBe(true);
      }
  }

  test('the favourites sheet keeps the focus and gives it back to «Избранное»', async ({ page }) => {
    const slovo = await openStand(page, 5);
    await slovo.favs.focus();
    await page.keyboard.press('Enter');
    await page.locator('#sheet.on').waitFor();
    await staysInside(page, '#sheet');
    expect(await page.evaluate(() => !!document.querySelector('#stack')?.closest('[inert]'))).toBe(true);
    await slovo.press(slovo.favClose);
    await expect(slovo.favs).toBeFocused();
    await expect(page.locator('[inert]')).toHaveCount(0);
  });

  test('a sheet opened from the favourites keeps the focus too', async ({ page }) => {
    const slovo = await openStand(page, 9, { seed: { 'slovo-2027-fav': [3] } });
    await slovo.press(slovo.favs);
    await slovo.press(slovo.favMinis.first());
    await expect(slovo.view).toHaveClass(/\bon\b/);
    await staysInside(page, '#view');
  });

  test('the style sheet keeps the focus and gives it back to «Стиль»', async ({ page }) => {
    const slovo = await openStand(page, 5);
    await slovo.style.focus();
    await page.keyboard.press('Enter');
    await page.locator('#tsheet.on').waitFor();
    await staysInside(page, '#tsheet');
    await slovo.press(slovo.styleClose);
    await expect(slovo.style).toBeFocused();
    await expect(page.locator('[inert]')).toHaveCount(0);
  });
});
