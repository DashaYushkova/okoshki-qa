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
    await slovo.favs.click();
    expect(await axeViolations(page, testInfo, { include: '#sheet', known: 'slovo' })).toEqual([]);
  });

  for (const theme of ['neon', 'glass'] as const) {
    test(`${theme} style keeps text readable (no contrast violations)`, async ({ page }, testInfo) => {
      await openStand(page, 5, { seed: { 'slovo-theme': JSON.stringify(theme) } });
      expect(await axeViolations(page, testInfo, { known: 'slovo' })).toEqual([]);
    });
  }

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
    const slovo = await openStand(page, 31);
    for (let i = 0; i < 31; i++) {
      const fits = await slovo.top.evaluate((el) => {
        const k = el.querySelector('.key') as HTMLElement | null;
        return !k || k.scrollWidth <= el.clientWidth;
      });
      expect(fits, `sheet ${31 - i}`).toBe(true);
      if (i < 30) await slovo.back.click();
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
