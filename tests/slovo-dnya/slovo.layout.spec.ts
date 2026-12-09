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
function measure(page: Page, inject?: { pre: string; key: string; post: string }, o: { strictDate?: boolean } = {}): Promise<Report> {
  return page.evaluate(([inj, strictDate]) => {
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
      // the no-break spaces (Б-20) go in before the phrase is fitted, as the stand's fitKey does it
      (window as unknown as { NB?: (n: Node) => void }).NB?.(el);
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
      if (strictDate) {
        // since site a00ebe6: at least 12 px from both edges, and the dot between month and weekday is 5 px whenever it shows
        const shown = [...date.children].filter((c) => getComputedStyle(c).display !== 'none').map((c) => c.getBoundingClientRect());
        const left = Math.min(...shown.map((b) => b.left)) - box.left, right = box.right - Math.max(...shown.map((b) => b.right));
        if (left < 11.5 || right < 11.5) out.problems.push(`${tag} date ${Math.round(Math.min(left, right))} px from the edge`);
        const sep = date.querySelector('.sep') as HTMLElement | null;
        if (sep && getComputedStyle(sep).display !== 'none' && Math.round(sep.getBoundingClientRect().width) !== 5) out.problems.push(`${tag} dot squeezed`);
      }
      if (pb.bottom > db.top + 1) out.problems.push(`${tag} phrase runs into the date`);
      el.remove();
      out.checked++;
    }
    return out;
  }, [inject, !!o.strictDate] as const);
}

const THEMES = ['paper', 'neon', 'glass'] as const;

test.describe('Слово дня · every sheet fits (stand) @ui', () => {
  for (const theme of THEMES)
    for (const lang of ['ru', 'en'] as const)
      test(`${theme}, ${lang.toUpperCase()}: all 31 stand sheets fit`, async ({ page }) => {
        await openStand(page, 5, { lang, seed: { 'slovo-theme': JSON.stringify(theme) } });
        const r = await measure(page, undefined, { strictDate: true }); // Б-19 fixed on the stand (site a00ebe6)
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
        const r = await measure(page, undefined, { strictDate: true }); // Б-19 in production since site 590047f
        expect(r.checked).toBe(365);
        expect(r.problems, 'sheets that do not fit (date and what spills over, no words)').toEqual([]);
      });
});

/**
 * Before Б-20 goes to production: the stand glues short words and numbers to the next word (site 8ea5f1e, 67bd7fc),
 * which changes how a phrase wraps. The stand only has placeholders, so this lays out the 365 real sheets with the
 * stand's typography script added to the real page. Same rules as above: CI only, dates only, never words.
 * Delete it once the script is in production (the check above then covers it).
 */
test.describe('Слово дня · every real sheet still fits with the stand typography (before Б-20 in production) @spoiler-guarded', () => {
  test.skip(!RUN_SPOILER_GUARDED, 'decodes secret content: runs only in CI or with SPOILER_GUARDED=1');
  for (const theme of THEMES)
    for (const lang of ['ru', 'en'] as const)
      test(`${theme}, ${lang.toUpperCase()}: all 365 sheets of 2027 fit with no-break spaces (dates only, nothing printed)`, async ({ page }) => {
        const stand = await (await page.request.get(ROUTES.standSlovo)).text();
        const script = /<script>(\/\* Typography \(Б-20[\s\S]*?)<\/script>/.exec(stand)?.[1];
        expect(!!script, 'the typography script of the stand').toBe(true);
        await page.clock.install({ time: at(2026, 12, 15) }); // the cover is shown: no sheet appears on screen
        await seedStorage(page, { 'slovo-theme': JSON.stringify(theme) });
        const slovo = new SlovoPage(page, ROUTES.slovo);
        await slovo.open({ lang });
        await slovo.ready();
        await page.addScriptTag({ content: script! });
        expect(await page.evaluate(() => typeof (window as unknown as { NB?: unknown }).NB)).toBe('function');
        const r = await measure(page, undefined, { strictDate: true });
        expect(r.checked).toBe(365);
        expect(r.problems, 'sheets that do not fit (date and what spills over, no words)').toEqual([]);
      });
});

test.describe('Слово дня · the date line on a narrow sheet (Б-19, site a00ebe6) @ui', () => {
  test('in Neon on the narrowest phones the weekday goes to its own line, without the dot', async ({ page }) => {
    test.skip(page.viewportSize()!.width > 320, 'only the 320 px phones need two lines');
    const slovo = await openStand(page, 25, { idx: 24, seed: { 'slovo-theme': JSON.stringify('neon') } });
    const r = await slovo.date.evaluate((d) => {
      const kids = [...d.children] as HTMLElement[]; // number, month, dot, weekday: the weekday is below the number when wrapped
      const lines = kids.at(-1)!.getBoundingClientRect().top >= kids[0].getBoundingClientRect().bottom - 2 ? 2 : 1;
      return { lines, dot: getComputedStyle(d.querySelector('.sep')!).display };
    });
    expect(r).toEqual({ lines: 2, dot: 'none' });
  });

  // The sheet size follows the screen's height too: on a short screen (iPhone 15 in Safari, 393×659) the sheet is
  // 176 px wide and the Neon date wraps by design. So the rule is: two lines only when one line cannot fit at 10 px.
  test('the date wraps only when one line cannot fit at 10 px with 12 px margins, and keeps its dot on one line', async ({ page }) => {
    const slovo = await openStand(page, 25, { idx: 24, seed: { 'slovo-theme': JSON.stringify('neon') } });
    const r = await slovo.date.evaluate((d) => {
      const kids = [...d.children] as HTMLElement[];
      const lines = kids.at(-1)!.getBoundingClientRect().top >= kids[0].getBoundingClientRect().bottom - 2 ? 2 : 1;
      const cs = getComputedStyle(d), fs = parseFloat(cs.fontSize), gap = parseFloat(cs.columnGap) || 0;
      const sep = d.querySelector('.sep') as HTMLElement;
      const visible = kids.filter((k) => k !== sep);
      const oneLine = visible.reduce((w, k) => w + k.getBoundingClientRect().width, 0) + 5 + gap * kids.length; // with the 5 px dot
      const page = d.closest('.page')!.getBoundingClientRect().width;
      return { lines, dot: Math.round(sep.getBoundingClientRect().width), fs, needAt10: (oneLine * 10) / fs, room: page - 24 };
    });
    if (r.lines === 1) expect(r.dot).toBe(5);
    else {
      expect(r.dot, 'the dot is hidden when the weekday has its own line').toBe(0);
      expect(r.needAt10, 'two lines although one line would fit at 10 px').toBeGreaterThan(r.room - 1);
    }
  });

  // Б-33 and Б-36, fixed on the stand (sites c2be380, 73d92e5): the date is never below 10 px in any style, fitted or
  // not: a style size under 10 px (Glass on short phones, 8.5–8.8 px before) is raised to 10 px, then the usual fitting
  // (two lines if one does not fit). Production keeps the old behaviour until the release (no prod test for it).
  const fitOf = (slovo: SlovoPage) => slovo.date.evaluate((d) => {
    const kids = [...d.children] as HTMLElement[];
    return {
      fitted: (d as HTMLElement).style.letterSpacing !== '', // fitKey sets it to 0 as soon as one line does not fit
      fs: parseFloat(getComputedStyle(d).fontSize),
      lines: kids.at(-1)!.getBoundingClientRect().top >= kids[0].getBoundingClientRect().bottom - 2 ? 2 : 1,
    };
  });
  for (const theme of THEMES)
    test(`${theme}, on this screen: the date is never smaller than 10 px (Б-33, Б-36)`, async ({ page }) => {
      const slovo = await openStand(page, 25, { idx: 24, seed: { 'slovo-theme': JSON.stringify(theme) } });
      const r = await fitOf(slovo);
      expect(r.fs).toBeGreaterThanOrEqual(10 - 0.01);
    });
  for (const theme of ['neon', 'glass'] as const)
    test(`${theme} on 320×568: the date is fitted to the 10 px floor and the weekday has its own line (Б-33)`, async ({ page }) => {
      await page.setViewportSize({ width: 320, height: 568 });
      const slovo = await openStand(page, 25, { idx: 24, seed: { 'slovo-theme': JSON.stringify(theme) } });
      const r = await fitOf(slovo);
      expect(r.fitted).toBe(true);
      expect(r.lines).toBe(2);
      expect(r.fs).toBeCloseTo(10, 1);
    });

  for (const [w, h] of [[375, 667], [393, 659]] as const)
    test(`glass on a short ${w}×${h} phone: the date is raised to 10 px and wraps (Б-36)`, async ({ page }) => {
      await page.setViewportSize({ width: w, height: h });
      const slovo = await openStand(page, 25, { idx: 24, seed: { 'slovo-theme': JSON.stringify('glass') } });
      const r = await fitOf(slovo);
      expect(r.fs).toBeCloseTo(10, 1);
      expect(r.lines).toBe(2);
    });

  test('glass on a tall phone (390×844) keeps its own size, above 10 px (Б-36)', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    const slovo = await openStand(page, 25, { idx: 24, seed: { 'slovo-theme': JSON.stringify('glass') } });
    const r = await fitOf(slovo);
    expect(r.fitted).toBe(false);
    expect(r.fs).toBeGreaterThan(12);
  });

  test('on a tall phone (393×852) the Neon date stays on one line with its dot', async ({ page }) => {
    await page.setViewportSize({ width: 393, height: 852 });
    const slovo = await openStand(page, 25, { idx: 24, seed: { 'slovo-theme': JSON.stringify('neon') } });
    const r = await slovo.date.evaluate((d) => {
      const kids = [...d.children] as HTMLElement[];
      const lines = kids.at(-1)!.getBoundingClientRect().top >= kids[0].getBoundingClientRect().bottom - 2 ? 2 : 1;
      return { lines, dot: Math.round(d.querySelector('.sep')!.getBoundingClientRect().width) };
    });
    expect(r).toEqual({ lines: 1, dot: 5 });
  });
});
