import { test, expect } from '../../src/fixtures/test';
import { RUN_SPOILER_GUARDED } from '../../src/config/env';
import { ROUTES } from '../../src/data/routes';
import { at } from '../../src/utils/dates';

/**
 * Does every real window of 2027 fit the screen? (Dasha, 8 Dec 2026: the stand holds placeholders, and a
 * Б-19-like defect only shows with the real, longer texts.) The real page is opened before the launch, each of
 * the 365 windows is rendered with the page's own openSheet() and measured: nothing in the window is wider than
 * the window. @spoiler-guarded: CI only, traces/screenshots/video off, the report names dates, never words.
 */
test.use({ trace: 'off', screenshot: 'off', video: 'off', reducedMotion: 'reduce' });

declare function openSheet(k: string): void;
declare function closeSheet(): void;

test.describe('Год с собой · every real window fits the screen @spoiler-guarded', () => {
  test.skip(!RUN_SPOILER_GUARDED, 'decodes secret content: runs only in CI or with SPOILER_GUARDED=1');
  for (const lang of ['ru', 'en'] as const)
    test(`${lang.toUpperCase()}: all 365 windows of 2027 fit (dates only, nothing printed)`, async ({ page }) => {
      await page.clock.install({ time: at(2026, 12, 15) }); // before the launch: the page itself shows nothing open
      await page.goto(`${ROUTES.god}?lang=${lang}`);
      await page.waitForLoadState('load');
      const r = await page.evaluate(() => {
        const out = { checked: 0, problems: [] as string[] };
        const sheet = document.getElementById('sheet')!;
        for (let d = new Date(2027, 0, 1); d.getFullYear() === 2027; d.setDate(d.getDate() + 1)) {
          const k = `2027-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
          openSheet(k);
          const box = sheet.getBoundingClientRect();
          if (sheet.scrollWidth > sheet.clientWidth + 1) out.problems.push(`${k} window scrolls sideways`);
          for (const el of sheet.querySelectorAll<HTMLElement>('h2, p, label, legend, summary, th, td, span, button')) {
            if (!el.getClientRects().length) continue;
            const b = el.getBoundingClientRect();
            if (el.scrollWidth > el.clientWidth + 1 && getComputedStyle(el).overflowX === 'visible' && el.clientWidth > 0) { out.problems.push(`${k} ${el.tagName.toLowerCase()} overflows`); break; }
            if (b.right > box.right + 1 || b.left < box.left - 1) { out.problems.push(`${k} ${el.tagName.toLowerCase()} sticks out`); break; }
          }
          closeSheet();
          out.checked++;
        }
        return out;
      });
      expect(r.checked).toBe(365);
      expect(r.problems, 'windows that do not fit (date and what, no words)').toEqual([]);
    });
});
