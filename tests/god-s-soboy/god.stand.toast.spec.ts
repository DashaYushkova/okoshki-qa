import { test, expect } from '../../src/fixtures/test';
import { openStand } from './helpers';

/**
 * The «locked» message (site 17eeb75, stand only; Dasha's phone screenshot of 10 Dec 2026, 00:39): it sits in the middle
 * of the screen and may use the full width up to 440 px, instead of half the screen with empty space on the right.
 * Since stand d5be7a8 (Dasha, 18 Dec 2026) the message is tight: as wide as its longest line plus the padding
 * (sides ~20 px), on phone and desktop.
 */
test.describe('Год с собой · the locked message layout (stand) @ui', () => {
  for (const [w, lang] of [[320, 'ru'], [390, 'ru'], [390, 'en'], [1280, 'ru']] as const)
    test(`${w} px, ${lang.toUpperCase()}: the message about a locked month is centred and fits its text`, async ({ page }) => {
      await page.setViewportSize({ width: w, height: 800 });
      const god = await openStand(page, 15, { lang });
      await god.clickLockedMonth(2);
      await expect(god.toast).toHaveClass(/\bon\b/);
      const box = await god.toast.evaluate((t) => {
        const r = t.getBoundingClientRect();
        const cs = getComputedStyle(t);
        const range = document.createRange();
        range.selectNodeContents(t);
        const lines = new Map<number, [number, number]>();
        for (const q of range.getClientRects()) {
          if (!q.width) continue;
          const key = Math.round(q.top);
          const [l, rr] = lines.get(key) ?? [q.left, q.right];
          lines.set(key, [Math.min(l, q.left), Math.max(rr, q.right)]);
        }
        const longest = Math.max(...[...lines.values()].map(([l, rr]) => rr - l));
        const inner = r.width - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight) -
          parseFloat(cs.borderLeftWidth) - parseFloat(cs.borderRightWidth);
        return { left: r.left, right: innerWidth - r.right, width: r.width, align: cs.textAlign, longest, inner,
          side: parseFloat(cs.paddingLeft) + parseFloat(cs.borderLeftWidth) };
      });
      expect(Math.abs(box.left - box.right), 'same margin on both sides').toBeLessThanOrEqual(1);
      expect(box.width, 'fits the screen with 16 px on each side, at most 440 px').toBeLessThanOrEqual(Math.min(w - 32, 440) + 0.5);
      expect(box.inner - box.longest, 'tight: as wide as its longest line').toBeLessThanOrEqual(2);
      expect(box.side, 'sides ~20 px').toBeGreaterThanOrEqual(16);
      expect(box.side).toBeLessThanOrEqual(24);
      expect(box.align).toBe('center');
    });
});
