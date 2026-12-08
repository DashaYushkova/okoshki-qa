import type { Page } from '@playwright/test';
import { test, expect } from '../../src/fixtures/test';
import { at } from '../../src/utils/dates';
import { openItogi, SPOILER_SAFE } from './helpers';

/**
 * The «Сюрприз» card (#lCard, the letter about the year on 31 December): first in the side column, and until
 * 31 December highlighted with a glowing star (site 2cdf0fd, 05196b0). Spoiler-safe: nothing is opened, the
 * card is read by its classes and position only.
 */
test.use({ ...SPOILER_SAFE });
const card = (page: Page) => page.locator('#lCard');
const star = (page: Page) => page.locator('#lCard svg.szstar');

test.describe('Итоги · the surprise card @ui', () => {
  test('until 31 December it is highlighted, with a decorative star sticking out above its top edge', async ({ page }) => {
    await openItogi(page, at(2026, 12, 8));
    await expect(card(page)).toHaveClass(/\bsur\b/);
    await expect(star(page)).toBeVisible();
    await expect(star(page)).toHaveAttribute('aria-hidden', 'true');
    await expect(star(page).locator('.sp')).toHaveCount(3);
    const c = (await card(page).boundingBox())!, s = (await star(page).boundingBox())!;
    expect(s.y, 'the star rises above the card').toBeLessThan(c.y);
    expect(s.x + s.width).toBeLessThanOrEqual(c.x + c.width + 1);
  });

  test('the star is never cut off by anything around it', async ({ page }) => {
    await openItogi(page, at(2026, 12, 8));
    await card(page).evaluate((el) => el.scrollIntoView({ block: 'center' })); // no stability wait: the star keeps swaying
    const clipped = await star(page).evaluate((svg) => {
      const r = svg.getBoundingClientRect();
      for (let el = svg.parentElement; el && el !== document.documentElement; el = el.parentElement) {
        const cs = getComputedStyle(el);
        if ([cs.overflow, cs.overflowX, cs.overflowY].some((v) => v !== 'visible') || cs.clipPath !== 'none') {
          const b = el.getBoundingClientRect();
          if (r.top < b.top - 0.5 || r.left < b.left - 0.5 || r.right > b.right + 0.5 || r.bottom > b.bottom + 0.5) return el.tagName + (el.id ? '#' + el.id : '');
        }
      }
      return null;
    });
    expect(clipped).toBeNull();
  });

  test('the heading does not run under the star', async ({ page }) => {
    await openItogi(page, at(2026, 12, 8));
    const h = page.locator('#lCard h3');
    const range = await h.evaluate((el) => { const r = document.createRange(); r.selectNodeContents(el); const b = r.getBoundingClientRect(); return { right: b.right, top: b.top, bottom: b.bottom }; });
    const s = (await star(page).boundingBox())!;
    const overlapsVertically = range.bottom > s.y && range.top < s.y + s.height;
    if (overlapsVertically) expect(range.right).toBeLessThanOrEqual(s.x + 1);
  });

  test('the star and its sparkles move gently', async ({ page }) => {
    await openItogi(page, at(2026, 12, 8));
    expect(await star(page).evaluate((e) => getComputedStyle(e).animationName)).not.toBe('none');
    expect(await star(page).locator('.sp').first().evaluate((e) => getComputedStyle(e).animationName)).not.toBe('none');
  });

  test.describe('with reduced motion', () => {
    test.use({ reducedMotion: 'reduce' });
    test('the star and its sparkles stay still', async ({ page }) => {
      await openItogi(page, at(2026, 12, 8));
      await expect(star(page)).toBeVisible();
      const moving = await page.locator('#lCard svg.szstar, #lCard svg.szstar .sp').evaluateAll((els) =>
        els.filter((e) => { const cs = getComputedStyle(e); return cs.animationName !== 'none' && parseFloat(cs.animationDuration) > 0.01 && cs.animationPlayState !== 'paused'; }).length);
      expect(moving).toBe(0);
    });
  });

  test('on 31 December it is a plain card again: no highlight, no star', async ({ page }) => {
    await openItogi(page, at(2026, 12, 31));
    await expect(card(page)).not.toHaveClass(/\bsur\b/);
    await expect(star(page)).toBeHidden();
  });

  test('in English it is highlighted the same way', async ({ page }) => {
    await openItogi(page, at(2026, 12, 8), { lang: 'en' });
    await expect(card(page)).toHaveClass(/\bsur\b/);
    await expect(star(page)).toBeVisible();
  });

  test('it is the first card next to the book: surprise → take it with you → backup', async ({ page }) => {
    await openItogi(page, at(2026, 12, 8));
    const order = await page.locator('aside > .card').evaluateAll((cards) => cards.map((c) => (c.id === 'lCard' ? 'surprise' : c.querySelector('#bPdf') ? 'take' : c.querySelector('#bBak') ? 'backup' : '?')));
    expect(order.filter((x) => x !== '?')).toEqual(['surprise', 'take', 'backup']);
  });

  test('on screen it comes right after «Открыть книгу» and its note, before the downloads', async ({ page }) => {
    await openItogi(page, at(2026, 12, 8));
    const c = (await card(page).boundingBox())!;
    const book = (await page.locator('#bOpen').boundingBox())!;
    const take = (await page.locator('aside .card:has(#bPdf)').boundingBox())!;
    const wide = page.viewportSize()!.width >= 900;
    if (wide) {
      expect(c.x, 'in the right column').toBeGreaterThan(book.x + book.width - 1);
      expect(c.y, 'at the top of the right column').toBeLessThanOrEqual(take.y);
    } else {
      expect(c.y, 'under the book button').toBeGreaterThan(book.y);
      expect(c.y + c.height, 'before the downloads').toBeLessThanOrEqual(take.y + 1);
    }
  });
});
