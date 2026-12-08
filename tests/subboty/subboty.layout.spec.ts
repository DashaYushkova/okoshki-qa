import { test, expect } from '../../src/fixtures/test';
import { RUN_SPOILER_GUARDED } from '../../src/config/env';
import { ROUTES } from '../../src/data/routes';
import { at } from '../../src/utils/dates';

/**
 * Does every real weekly bonus question fit its card? (Dasha, 8 Dec 2026: the stand holds placeholders, and a
 * Б-19-like defect only shows with the real texts.) The real page is opened after the year has ended, so every
 * surprise can be decoded by the page's own surprise(i); each is laid out hidden in a flight card of the page's
 * own style at this device's width and measured. @spoiler-guarded: CI only, traces/screenshots/video off,
 * the report names Saturdays by number, never words.
 */
test.use({ trace: 'off', screenshot: 'off', video: 'off', reducedMotion: 'reduce' });

declare function surprise(i: number): { q: string } | null;

test.describe('Офлайн-субботы · every real bonus question fits its card @spoiler-guarded', () => {
  test.skip(!RUN_SPOILER_GUARDED, 'decodes secret content: runs only in CI or with SPOILER_GUARDED=1');
  for (const lang of ['ru', 'en'] as const)
    test(`${lang.toUpperCase()}: all 52 bonus questions fit (numbers only, nothing printed)`, async ({ page }) => {
      await page.clock.install({ time: at(2028, 1, 10) });
      await page.goto(`${ROUTES.subboty}?lang=${lang}`);
      await page.waitForLoadState('load');
      const r = await page.evaluate(() => {
        const out = { checked: 0, problems: [] as string[] };
        const host = document.querySelector('main') ?? document.body;
        const card = document.createElement('section');
        card.className = 'card';
        card.style.visibility = 'hidden';
        card.innerHTML = '<div class="letter jbonus"><small>·</small><div class="bq"></div><p>·</p></div>';
        host.appendChild(card);
        const bq = card.querySelector<HTMLElement>('.bq')!;
        for (let i = 0; i < 52; i++) {
          const s = surprise(i);
          if (!s || !String(s.q ?? '').trim()) { out.problems.push(`Saturday ${i + 1}: no question`); continue; }
          bq.textContent = s.q;
          const box = card.getBoundingClientRect(), b = bq.getBoundingClientRect();
          if (bq.scrollWidth > bq.clientWidth + 1 || b.right > box.right + 1) out.problems.push(`Saturday ${i + 1}: the question is wider than its card`);
          out.checked++;
        }
        card.remove();
        return out;
      });
      expect(r.problems, 'bonus questions that do not fit (Saturday numbers, no words)').toEqual([]);
      expect(r.checked).toBe(52);
    });
});
