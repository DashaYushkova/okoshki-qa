import type { Page } from '@playwright/test';
import { ItogiPage } from '../../src/pages/ItogiPage';
import { breakStorage } from '../../src/utils/storage';

/**
 * «Итоги года» rules for this suite:
 *  - read-only: the tests only open the public page in a clean browser; the site and its repo are never touched;
 *  - no spoilers: the questions are plain text in the page and still a surprise for the author, so tests
 *    never read window text, never open a window other than the first one (1 December, already seen),
 *    and run with traces, screenshots and videos switched off.
 */
/** No traces, screenshots, video or page snapshot on failure: the «Итоги» pages hold the real questions (CLAUDE.md). */
export const SPOILER_SAFE = { trace: 'off', screenshot: 'off', video: 'off', pageSnapshotOnFailure: false } as const;

export async function openItogi(page: Page, when: Date, o: { lang?: 'ru' | 'en'; storage?: 'blocked' | 'full'; path?: string } = {}) {
  await page.clock.install({ time: when });
  if (o.storage) await breakStorage(page, o.storage);
  const it = new ItogiPage(page, o.path);
  await it.open({ lang: o.lang });
  return it;
}

/** Door states as short codes, without touching any text: L = locked, A = can open, T = today, O = opened, D = answered. */
export async function doorStates(page: Page): Promise<string> {
  return page.$$eval('#grid .door', (ds) =>
    ds.map((d) => (d.classList.contains('done') ? 'D' : d.classList.contains('open') ? 'O' : d.classList.contains('today') ? 'T' : d.classList.contains('avail') ? 'A' : d.classList.contains('lock') ? 'L' : '?')).join(''),
  );
}

/**
 * The scrollbars of an open window (site c376e81: soft light ones with a mouse, the system ones on touch), read
 * from computed styles and style rules only, never from the window's text.
 */
export async function sheetScrollbars(page: Page) {
  const fine = await page.evaluate(() => matchMedia('(hover:hover) and (pointer:fine)').matches);
  const schemes = await page.evaluate(() => Array.from(document.querySelectorAll('.sheet, .sheet textarea')).map((e) => getComputedStyle(e).colorScheme));
  const thumb = await page.evaluate(() => {
    const out: string[] = [];
    const walk = (rules: CSSRuleList) => {
      for (const r of Array.from(rules)) {
        if (r instanceof CSSStyleRule) { if (r.selectorText.includes('.sheet::-webkit-scrollbar-thumb') && !r.selectorText.includes(':hover')) out.push(r.style.borderRadius); }
        else if ('cssRules' in r) walk((r as CSSGroupingRule).cssRules);
      }
    };
    for (const sh of Array.from(document.styleSheets)) { try { walk(sh.cssRules); } catch { /* cross-origin sheet */ } }
    return out;
  });
  return { fine, schemes, thumb };
}
