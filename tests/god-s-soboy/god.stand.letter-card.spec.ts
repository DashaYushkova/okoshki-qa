import { test, expect } from '../../src/fixtures/test';
import { openStandAt } from './helpers';

/**
 * Б-23 (stand since site f3a840a): the «Письмо» card is the first card next to the book, highlighted like the
 * «Итоги» surprise: a warm frame, a gently rocking envelope with sparkles (decorative, still with reduced motion),
 * and on a letter day (the last day of a month and later) the envelope is open.
 */
test.describe('Год с собой · the letter card (Б-23) @ui', () => {
  test('it is the first card of the side column', async ({ page }) => {
    await openStandAt(page, '2027-01-15T12:00');
    const ids = await page.locator('aside .card').evaluateAll((cs) => cs.map((c) => c.id || 'card'));
    expect(ids[0]).toBe('lCard');
  });

  test('on a phone it comes right after the book, above the other cards', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await openStandAt(page, '2027-01-15T12:00');
    const top = (sel: string) => page.locator(sel).first().evaluate((e) => e.getBoundingClientRect().top + scrollY);
    const book = await top('#bOpen'), letter = await top('#lCard'), next = await top('aside .card:not(#lCard)');
    expect(letter).toBeGreaterThan(book);
    expect(letter).toBeLessThan(next);
  });

  test('it is highlighted, with a decorative envelope that does not cover the title', async ({ page }) => {
    await openStandAt(page, '2027-01-15T12:00');
    const card = page.locator('#lCard');
    await expect(card).toHaveClass(/\bsur\b/);
    const env = card.locator('svg.lenv');
    await expect(env).toBeVisible();
    await expect(env).toHaveAttribute('aria-hidden', 'true');
    // the title's text (not its full-width block) ends before the envelope wherever the two share a line
    for (const w of [320, 390, 1280]) {
      await page.setViewportSize({ width: w, height: 900 });
      const overlap = await card.evaluate((c) => {
        const h = c.querySelector('h3')!, r = document.createRange();
        r.selectNodeContents(h);
        const t = r.getBoundingClientRect(), e = c.querySelector('svg.lenv')!.getBoundingClientRect();
        const sameLine = t.top < e.bottom && e.top < t.bottom;
        return sameLine ? Math.max(0, t.right - e.left) : 0;
      });
      expect(overlap, `${w}px`).toBeLessThanOrEqual(1);
    }
  });

  test('the envelope rocks, and stands still with reduced motion', async ({ page }) => {
    await openStandAt(page, '2027-01-15T12:00');
    expect(await page.locator('#lCard svg.lenv').evaluate((el) => el.getAnimations({ subtree: true }).length)).toBeGreaterThan(0);
  });

  test.describe('with reduced motion', () => {
    test.use({ reducedMotion: 'reduce' });
    test('nothing in the card moves', async ({ page }) => {
      await openStandAt(page, '2027-01-31T12:00');
      expect(await page.locator('#lCard').evaluate((el) => el.getAnimations({ subtree: true }).filter((a) => a.playState === 'running').length)).toBe(0);
    });
  });

  test('before the last day of the month the envelope is closed; on the last day it opens', async ({ page }) => {
    await openStandAt(page, '2027-01-30T12:00');
    await expect(page.locator('#lCard')).not.toHaveClass(/\bready\b/);
    await page.locator('#gDay').click();
    await expect(page.locator('#lCard')).toHaveClass(/\bready\b/);
    await expect(page.locator('#lCard .pap')).toBeVisible();
  });

  test('the card keeps its texts and controls in English', async ({ page }) => {
    await openStandAt(page, '2027-01-31T12:00', { lang: 'en' });
    await expect(page.locator('#lCard')).toHaveClass(/\bsur\b/);
    await expect(page.locator('#lCard #lBox')).toBeVisible();
  });
});
