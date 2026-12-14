import { test, expect } from '../fixtures/test';
import type { Page } from '@playwright/test';
import { horizontalOverflow } from './layout';

/**
 * The handle that hides a stand panel (stand c8a3e43, Dasha, 14 Dec 2026): «▾» on the top edge of the panel of every
 * stand hides it, so the page looks as on the site; a round «▴» button in the bottom-right corner brings it back. The
 * choice is one for all stands (localStorage «stand-fold», no «test:» prefix) and survives a reload; the panel keeps its
 * size and layout while shown. Each calendar folder calls this with its stand, so a failure is counted where it shows.
 */
const LABELS = {
  ru: { hide: 'Скрыть панель стенда: страница как на сайте', show: 'Показать панель стенда' },
  en: { hide: 'Hide the stand panel: the page as on the site', show: 'Show the stand panel' },
} as const;

type Opts = {
  /** Open the stand as its tests do (clock, seeds); must end with the page loaded. */
  open: (page: Page, lang?: 'ru' | 'en') => Promise<void>;
  /** Whether hiding leaves no body padding (not «Офлайн-субботы», which pads its .wrap, nor «Слово дня», padded by its layout). */
  bodyPad?: boolean;
};

export function describeStandFold(title: string, o: Opts) {
  test.describe(`${title} · the stand panel can be hidden (c8a3e43) @e2e @a11y`, () => {
    const panel = (page: Page) => page.locator('.st-panel');
    const hide = (page: Page) => page.locator('.st-panel .st-hide');
    const pill = (page: Page) => page.locator('button.st-pill');

    test('the panel shows its «▾» handle on the top edge; the round «▴» button is not shown', async ({ page }) => {
      await o.open(page);
      await expect(panel(page)).toHaveCount(1);
      await expect(panel(page)).toBeVisible();
      const h = hide(page);
      await expect(h).toHaveText('▾');
      await expect(h).toHaveAttribute('aria-label', LABELS.ru.hide);
      await expect(h).toHaveAttribute('aria-expanded', 'true');
      const id = await panel(page).getAttribute('id');
      expect(id, 'the panel has an id').toBeTruthy();
      await expect(h).toHaveAttribute('aria-controls', id!);
      // on the top edge: its top is above the panel's, its bottom inside it
      const [hb, pb] = [await h.boundingBox(), await panel(page).boundingBox()];
      expect(hb!.y, 'above the panel').toBeLessThan(pb!.y);
      expect(hb!.y + hb!.height, 'and over its edge').toBeGreaterThan(pb!.y);
      await expect(pill(page)).toBeHidden();
      await expect(page.locator('html')).not.toHaveClass(/\bstand-fold\b/);
      // it covers none of the panel's buttons, fields or texts
      const hits = await page.evaluate(() => {
        const h = document.querySelector('.st-panel .st-hide')!.getBoundingClientRect();
        const cross = (r: DOMRect) => r.width > 0 && r.height > 0 && r.left < h.right && r.right > h.left && r.top < h.bottom && r.bottom > h.top;
        return [...document.querySelectorAll('.st-panel *')].filter((e) => !e.classList.contains('st-hide') && !e.closest('.st-hide'))
          .filter((e) => e.matches('button, a, input, select, label, output') || [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent!.trim()))
          .filter((e) => cross(e.getBoundingClientRect())).map((e) => e.tagName.toLowerCase() + (e.id ? '#' + e.id : ''));
      });
      expect(hits, 'the handle covers nothing of the panel').toEqual([]);
    });

    test('«▾» hides the panel, the page takes no room for it, «▴» sits in the bottom-right corner with the focus; «▴» brings the same panel back', async ({ page }) => {
      await o.open(page);
      const before = await panel(page).boundingBox();
      await hide(page).click();
      await expect(panel(page)).toBeHidden();
      await expect(page.locator('html')).toHaveClass(/\bstand-fold\b/);
      if (o.bodyPad !== false) expect(await page.evaluate(() => parseFloat(getComputedStyle(document.body).paddingBottom) || 0), 'no room kept for the panel').toBe(0);
      const p = pill(page);
      await expect(p).toBeVisible();
      await expect(p).toBeFocused();
      await expect(p).toHaveText('▴');
      await expect(p).toHaveAttribute('aria-label', LABELS.ru.show);
      await expect(p).toHaveAttribute('aria-expanded', 'false');
      const vp = page.viewportSize()!;
      const b = (await p.boundingBox())!;
      expect(Math.round(b.width), 'round button, 28 px').toBe(28);
      expect(Math.round(b.height)).toBe(28);
      expect(vp.width - (b.x + b.width), 'at the right edge').toBeLessThanOrEqual(8);
      expect(vp.height - (b.y + b.height), 'at the bottom edge').toBeLessThanOrEqual(8);
      expect(await horizontalOverflow(page)).toEqual([]);
      expect(await page.evaluate(() => localStorage.getItem('stand-fold'))).toBe('1');
      await p.click();
      await expect(panel(page)).toBeVisible();
      await expect(p).toBeHidden();
      await expect(hide(page)).toBeFocused();
      expect(await page.evaluate(() => localStorage.getItem('stand-fold')), 'the choice is cleared').toBeNull();
      const after = await panel(page).boundingBox();
      for (const k of ['x', 'y', 'width', 'height'] as const) expect(Math.round(after![k]), `the panel keeps its ${k}`).toBe(Math.round(before![k]));
    });

    test('hidden stays hidden after a reload and on another stand; Enter on «▴» brings it back; a cleared storage («Сначала») shows it', async ({ page }) => {
      await o.open(page);
      await hide(page).click();
      await page.reload({ waitUntil: 'load' });
      await expect(panel(page)).toBeHidden();
      await expect(pill(page)).toBeVisible();
      // one choice for all stands
      const here = new URL(page.url()).pathname;
      await page.goto(here === '/test/' ? '/test/subboty/' : '/test/', { waitUntil: 'load' });
      await expect(panel(page)).toBeHidden();
      await expect(pill(page)).toBeVisible();
      await page.goBack({ waitUntil: 'load' });
      await pill(page).focus();
      await page.keyboard.press('Enter');
      await expect(panel(page)).toBeVisible();
      await hide(page).click();
      await page.evaluate(() => localStorage.clear()); // what «Сначала» does
      await page.reload({ waitUntil: 'load' });
      await expect(panel(page)).toBeVisible();
    });

    test('in English: «Hide the stand panel…» and «Show the stand panel»', async ({ page }) => {
      await o.open(page, 'en');
      await expect(hide(page)).toHaveAttribute('aria-label', LABELS.en.hide);
      await hide(page).click();
      await expect(pill(page)).toHaveAttribute('aria-label', LABELS.en.show);
    });
  });
}
