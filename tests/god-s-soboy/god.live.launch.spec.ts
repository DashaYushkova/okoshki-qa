import { test, expect } from '../../src/fixtures/test';
import type { Page } from '@playwright/test';
import { ROUTES } from '../../src/data/routes';
import { GodPage } from '../../src/pages/GodPage';
import { captureDownload } from '../../src/utils/files';
import { horizontalOverflow } from '../../src/utils/layout';
import { blockVisitCounter } from '../../src/utils/visits';
import { BASE_URL } from '../../src/config/env';
import { GOOGLE_FONTS } from '../../src/data/routes';
import { DECLARED_ANALYTICS } from '../../src/data/known-issues';

/**
 * The REAL «Год с собой» at and after its launch on 1 January 2027 (Dasha, 13 Dec 2026, 00:19: cover the launch on the
 * live site, not only on the stand). From here on the page shows the real questions, so these tests follow the rules of
 * «Итоги» (CLAUDE.md): no trace, screenshot, video or page snapshot, no axe report; state is read through classes,
 * counters, the stored data and the downloaded file, never through the text of a window, a month theme or the book;
 * whatever might contain such text is checked as a yes/no, so a failure message cannot quote it. Only the visitor's own
 * placeholder answer is typed and looked for.
 */
test.use({ reducedMotion: 'reduce', trace: 'off', screenshot: 'off', video: 'off', pageSnapshotOnFailure: false });

const ANSWER = 'тестовый ответ из автотеста';
const k = (m: number, d: number) => `2027-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;

async function openReal(page: Page, when: Date, lang: 'ru' | 'en' = 'ru') {
  await page.clock.install({ time: when });
  const god = new GodPage(page, lang === 'en' ? ROUTES.godEn : ROUTES.god);
  await god.open();
  return god;
}
/** The classes of every window in the grid, e.g. ['avail today', 'lock', …]; never its label. */
const states = (page: Page) => page.$$eval('#grid .door', (ds) => ds.map((d) => [...d.classList].filter((c) => c !== 'door').sort().join(' ')));
const count = (xs: string[]) => xs.reduce<Record<string, number>>((m, x) => ((m[x] = (m[x] ?? 0) + 1), m), {});
/** Month tabs as «o» (can be opened) and «x» (locked), January first. */
const tabs = (page: Page) => page.$$eval('#mtabs button', (bs) => bs.map((b) => (b.getAttribute('aria-disabled') === 'true' ? 'x' : 'o')).join(''));

test.describe('Год с собой (live) · the launch on 1 January 2027 @e2e @smoke', () => {
  test('at midnight the page reloads by itself: window 1 is today’s, the other 30 and February stay locked', async ({ page }) => {
    const god = await openReal(page, new Date(2026, 11, 31, 23, 59, 30));
    expect(count(await states(page))).toEqual({ lock: 31 });
    await expect(god.soon).toBeVisible();
    await page.clock.runFor(60_000);
    await page.waitForLoadState('load');
    await expect(god.door(k(1, 1))).toHaveClass(/\btoday\b/);
    expect(count(await states(page))).toEqual({ 'avail today': 1, lock: 30 });
    await expect(god.soon).toBeHidden();
    expect(await tabs(page)).toBe('oxxxxxxxxxxx');
    await expect(god.opened).toHaveText('0');
  });

  for (const lang of ['ru', 'en'] as const)
    test(`${lang.toUpperCase()}: on 1 January window 1 opens, saves the answer by itself and counts as opened and answered`, async ({ page }) => {
      const god = await openReal(page, new Date(2027, 0, 1, 12), lang);
      expect(await page.evaluate(() => document.documentElement.lang)).toBe(lang);
      expect(count(await states(page))).toEqual({ 'avail today': 1, lock: 30 });
      await god.openDoor(k(1, 1));
      await expect(god.sheet).toBeVisible();
      expect(await god.sheetFields.count(), 'the window has fields').toBeGreaterThan(0);
      await expect(page.locator('#sheet button.nav'), 'no ‹ › with only one window opened (Б-47)').toHaveCount(0);
      await god.answer(ANSWER);
      await expect(god.saveState).toHaveText(lang === 'ru' ? 'Сохранено' : 'Saved');
      await god.closeSheet();
      await expect(god.door(k(1, 1))).toHaveClass(/\bopen\b/);
      await expect(god.door(k(1, 1))).toHaveClass(/\bans\b/);
      await expect(god.opened).toHaveText('1');
      await expect(god.answered).toHaveText('1');
      const st = await page.evaluate(() => JSON.parse(localStorage.getItem('god-2027') ?? 'null'));
      expect(st?.opened?.[k(1, 1)], 'stored under the real key god-2027').toBe(1);
      expect(Object.values(st?.ans?.[k(1, 1)] ?? {}).includes(ANSWER), 'the answer is in the stored data').toBe(true);
      expect(Object.keys(st?.ans ?? {}), 'nothing else answered').toEqual([k(1, 1)]);
    });

  test('the answer survives a reload and the window opens again with it', async ({ page }) => {
    const god = await openReal(page, new Date(2027, 0, 1, 12));
    await god.openDoor(k(1, 1));
    await god.answer(ANSWER);
    await god.closeSheet();
    await god.reload();
    await expect(god.door(k(1, 1))).toHaveClass(/\bans\b/);
    await god.openDoor(k(1, 1));
    expect(await page.locator('#sheet textarea[data-i], #sheet input[type=text][data-i]').first().inputValue() === ANSWER, 'the answer is back').toBe(true);
  });

  test('a locked window answers a knock with a message and opens nothing', async ({ page }) => {
    const god = await openReal(page, new Date(2027, 0, 1, 12));
    await god.door(k(1, 2)).click();
    await expect(god.toast).toHaveClass(/\bon\b/);
    await expect(god.veil).not.toHaveClass(/\bon\b/);
    await expect(god.opened).toHaveText('0');
  });

  test('on 2 January window 2 is today’s and window 1, missed, can still be opened', async ({ page }) => {
    const god = await openReal(page, new Date(2027, 0, 2, 12));
    expect(await states(page)).toEqual(['early', 'avail today', ...Array(29).fill('lock')]);
    await god.openDoor(k(1, 1));
    await expect(god.sheet).toBeVisible();
    await god.closeSheet();
    await expect(god.door(k(1, 1))).toHaveClass(/\bopen\b/);
    await expect(god.door(k(1, 2))).toHaveClass(/\btoday\b/);
  });

  test('yesterday’s window has no › to today’s until today’s is opened from the calendar (Б-47: by design)', async ({ page }) => {
    const god = await openReal(page, new Date(2027, 0, 2, 12));
    await god.openDoor(k(1, 1));
    await expect(page.locator('#sheet button.nav[data-go]')).toHaveCount(0);
    await god.closeSheet();
    await god.openDoor(k(1, 2));
    await god.closeSheet();
    await god.openDoor(k(1, 1));
    expect(await page.locator('#sheet button.nav').count(), 'now window 1 leads to window 2').toBe(1);
  });

  test('on 1 February the February tab opens with 28 windows, the 1st today’s and the rest locked', async ({ page }) => {
    await openReal(page, new Date(2027, 1, 1, 12));
    expect(await tabs(page)).toBe('ooxxxxxxxxxx');
    expect(count(await states(page))).toEqual({ 'avail today': 1, lock: 27 });
  });

  test('the book: after one answer it opens with one entry and closes again', async ({ page }) => {
    const god = await openReal(page, new Date(2027, 0, 1, 12));
    await god.openDoor(k(1, 1));
    await god.answer(ANSWER);
    await god.closeSheet();
    await expect(god.bookOpen).toBeEnabled();
    await god.bookOpen.click();
    await expect(god.bookVeil).toHaveClass(/\bon\b/);
    await expect(god.bookEntries.locator('article.ent')).toHaveCount(1);
    expect(await god.bookEntries.evaluate((e, a) => (e.textContent ?? '').replace(/\u00a0/g, ' ').includes(a), ANSWER), 'the answer is in the book').toBe(true);
    await page.keyboard.press('Escape');
    await expect(god.bookVeil).not.toHaveClass(/\bon\b/);
  });

  test('a backup taken on 1 January holds the answer and the start date, and a new device takes it back', async ({ page, browser }) => {
    const god = await openReal(page, new Date(2027, 0, 1, 12));
    await god.openDoor(k(1, 1));
    await god.answer(ANSWER);
    await god.closeSheet();
    const { name, text } = await captureDownload(page, () => god.backup.click());
    expect(name).toBe('god-s-soboy-2027-kopiya.json');
    const b = JSON.parse(text) as { app: string; year: number; start: string; opened: Record<string, number>; ans: Record<string, Record<string, string>> };
    expect([b.app, b.year, b.start, b.opened[k(1, 1)]]).toEqual(['god-s-soboy', 2027, k(1, 1), 1]);
    expect(Object.values(b.ans[k(1, 1)] ?? {}).includes(ANSWER), 'the answer is in the backup').toBe(true);

    const ctx = await browser.newContext({ reducedMotion: 'reduce' });
    await blockVisitCounter(ctx);
    const other = await ctx.newPage();
    const god2 = await openReal(other, new Date(2027, 0, 1, 13));
    await god2.importInput.setInputFiles({ name: 'kopiya.json', mimeType: 'application/json', buffer: Buffer.from(text) });
    await expect(god2.door(k(1, 1))).toHaveClass(/\bans\b/);
    await expect(god2.answered).toHaveText('1');
    await ctx.close();
  });

  test('with window 1 open nothing sticks out sideways, and the page asks no other site for anything', async ({ page, network }) => {
    const god = await openReal(page, new Date(2027, 0, 1, 12));
    for (const w of [320, 390, 1280]) {
      await page.setViewportSize({ width: w, height: 800 });
      await god.reload();
      await god.openDoor(k(1, 1));
      expect(await horizontalOverflow(page), `${w} px`).toEqual([]);
      await god.closeSheet();
    }
    expect(network.foreignHosts([new URL(BASE_URL).hostname], [...GOOGLE_FONTS, ...DECLARED_ANALYTICS.cloudflare.hosts]), 'other hosts').toEqual([]);
    expect(network.outgoingWrites().map((r) => `${r.method()} ${new URL(r.url()).pathname}`), 'nothing sent').toEqual([]);
  });
});
