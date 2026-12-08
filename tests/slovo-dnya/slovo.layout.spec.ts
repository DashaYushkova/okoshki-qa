import type { Page } from '@playwright/test';
import { test, expect } from '../../src/fixtures/test';
import { RUN_SPOILER_GUARDED } from '../../src/config/env';
import { ROUTES } from '../../src/data/routes';
import { SlovoPage } from '../../src/pages/SlovoPage';
import { at } from '../../src/utils/dates';
import { seedStorage } from '../../src/utils/storage';
import { openStand } from './helpers';

/**
 * Does every sheet fit its pad? Each sheet of the year is laid out off-screen (hidden) with the page's own code
 * (makePage + fitKey) in every style and language, and measured: the key word inside the sheet, the beginning and
 * the end of the phrase in at most two lines, the date inside, the phrase above the date.
 * On the stand this runs everywhere (placeholders). On the real calendar it decodes the real phrases in the browser,
 * so it is @spoiler-guarded: CI only, traces/screenshots/video off, and it reports dates only, never words.
 */
test.use({ trace: 'off', screenshot: 'off', video: 'off', reducedMotion: 'reduce' });

type Sheet = { i: number; d: number; m: number };
declare const PAGES: Sheet[];
declare function makePage(p: Sheet): HTMLElement;
declare function fitKey(el: HTMLElement): void;
type Report = { checked: number; problems: string[] };

/** Lay every sheet out and measure it; `inject` replaces the words of the first sheet (self-test of the checker). */
function measure(page: Page, inject?: { pre: string; key: string; post: string }): Promise<Report> {
  return page.evaluate((inj) => {
    const stack = document.getElementById('stack')!;
    const linesOf = (x: Element | null) => {
      if (!x) return 0;
      const r = document.createRange();
      r.selectNodeContents(x);
      return new Set([...r.getClientRects()].filter((q) => q.width > 0).map((q) => Math.round(q.top))).size;
    };
    const out: Report = { checked: 0, problems: [] };
    for (const p of inj ? PAGES.slice(0, 1) : PAGES) {
      const el = makePage(p);
      el.style.visibility = 'hidden';
      el.style.pointerEvents = 'none';
      stack.appendChild(el);
      if (inj) {
        el.querySelector('.pre')!.textContent = inj.pre;
        el.querySelector('.key span')!.textContent = inj.key;
        let post = el.querySelector('.post');
        if (!post) { post = document.createElement('div'); post.className = 'post'; el.querySelector('.phrase')!.append(post); }
        post.textContent = inj.post;
      }
      fitKey(el);
      const tag = `${p.d}.${String(p.m + 1).padStart(2, '0')}`, box = el.getBoundingClientRect();
      const key = el.querySelector('.key') as HTMLElement, date = el.querySelector('.date') as HTMLElement, phrase = el.querySelector('.phrase') as HTMLElement;
      const kb = key.getBoundingClientRect(), db = date.getBoundingClientRect(), pb = phrase.getBoundingClientRect();
      if (key.scrollWidth > el.clientWidth || kb.left < box.left - 1 || kb.right > box.right + 1) out.problems.push(`${tag} key too wide`);
      if (linesOf(key) > 2) out.problems.push(`${tag} key on ${linesOf(key)} lines`);
      for (const part of ['.pre', '.post']) if (linesOf(el.querySelector(part)) > 2) out.problems.push(`${tag} ${part.slice(1)} on ${linesOf(el.querySelector(part))} lines`);
      // the date line may run a few pixels past its own box on the smallest phones (fitKey stops at 12 px),
      // but every word of it must stay on the sheet
      const ends = [...date.children].map((c) => c.getBoundingClientRect().right);
      if (Math.max(...ends) > box.right + 0.5 || db.bottom > box.bottom + 1) out.problems.push(`${tag} date runs off the sheet`);
      if (pb.bottom > db.top + 1) out.problems.push(`${tag} phrase runs into the date`);
      el.remove();
      out.checked++;
    }
    return out;
  }, inject);
}

const THEMES = ['paper', 'neon', 'glass'] as const;

test.describe('Слово дня · every sheet fits (stand) @ui', () => {
  for (const theme of THEMES)
    for (const lang of ['ru', 'en'] as const)
      test(`${theme}, ${lang.toUpperCase()}: all 31 stand sheets fit`, async ({ page }) => {
        const w = page.viewportSize()!.width;
        test.fail(theme === 'neon' && w <= 360 && (lang === 'ru' || w <= 320), 'Б-19: in Neon the date line of long weekdays («воскресенье», «понедельник», "Wednesday") is cut by the sheet edge on 320–360 px phones');
        await openStand(page, 5, { lang, seed: { 'slovo-theme': JSON.stringify(theme) } });
        const r = await measure(page);
        expect(r.checked).toBe(31);
        expect(r.problems).toEqual([]);
      });

  test('the check itself notices a phrase that cannot fit', async ({ page }) => {
    await openStand(page, 5);
    const long = 'очень длинное начало фразы, которое никак не помещается в две строки даже самым мелким шрифтом на листке '.repeat(4);
    const r = await measure(page, { pre: long, key: 'длинноеслово', post: long });
    expect(r.problems.some((x) => / pre on \d+ lines$/.test(x))).toBe(true);
    expect(r.problems.some((x) => / post on \d+ lines$/.test(x))).toBe(true);
  });
});

test.describe('Слово дня · every real sheet fits @spoiler-guarded', () => {
  test.skip(!RUN_SPOILER_GUARDED, 'decodes secret content: runs only in CI or with SPOILER_GUARDED=1');
  for (const theme of THEMES)
    for (const lang of ['ru', 'en'] as const)
      test(`${theme}, ${lang.toUpperCase()}: all 365 sheets of 2027 fit (dates only, nothing printed)`, async ({ page }) => {
        await page.clock.install({ time: at(2026, 12, 15) }); // the cover is shown: no sheet appears on screen
        await seedStorage(page, { 'slovo-theme': JSON.stringify(theme) });
        const slovo = new SlovoPage(page, ROUTES.slovo);
        await slovo.open({ lang });
        await slovo.ready();
        const r = await measure(page);
        expect(r.checked).toBe(365);
        expect(r.problems, 'sheets that do not fit (date and what spills over, no words)').toEqual([]); // Б-19 (neon dates on 320–360 px) shows here too until it is fixed
      });
});
