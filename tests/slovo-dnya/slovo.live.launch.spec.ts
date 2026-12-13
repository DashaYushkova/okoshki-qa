import { test, expect } from '../../src/fixtures/test';
import type { Page } from '@playwright/test';
import { ROUTES } from '../../src/data/routes';
import { at } from '../../src/utils/dates';
import { SlovoPage } from '../../src/pages/SlovoPage';
import { horizontalOverflow } from '../../src/utils/layout';
import { readStorage, seedStorage } from '../../src/utils/storage';

/**
 * The REAL «Слово дня» from 1 January 2027 (Dasha, 13 Dec 2026, 00:19: cover the launch on the live site). Here the
 * sheets carry the real phrases, so these tests follow the rules of «Итоги» (CLAUDE.md): no trace, screenshot, video or
 * page snapshot; they read the date line, classes, buttons, hints and stored indexes, never a phrase. What was copied
 * is checked as a yes/no, so a failure message cannot quote it.
 */
test.use({ reducedMotion: 'reduce', trace: 'off', screenshot: 'off', video: 'off', pageSnapshotOnFailure: false });

async function openReal(page: Page, when: Date, o: { lang?: 'ru' | 'en'; idx?: number } = {}) {
  if (o.idx !== undefined) await seedStorage(page, { 'slovo-2027-idx': o.idx, 'slovo-2027-hinted': true });
  await page.clock.install({ time: when });
  const slovo = new SlovoPage(page, ROUTES.slovo);
  await slovo.open({ lang: o.lang ?? 'ru' });
  await slovo.ready();
  return slovo;
}
const dateLine = (s: SlovoPage) => s.date.evaluate((e) => (e as HTMLElement).innerText.replace(/\s+/g, ' ').trim().toLowerCase());
const idx = (page: Page) => readStorage<number>(page, 'slovo-2027-idx');

test.describe('Слово дня (live) · the start on 1 January 2027 @e2e @smoke', () => {
  test('on 1 January the cover tears off and the 1 January sheet is on top, with its heart and «Скопировать фразу»', async ({ page }) => {
    const slovo = await openReal(page, at(2027, 1, 1, 12));
    await expect(slovo.cover.locator('.cst')).toHaveText('потяни вниз, чтобы начать');
    await slovo.tearByKey();
    await expect(slovo.cover).toHaveCount(0);
    expect(await dateLine(slovo)).toBe('1 января пятница');
    await expect(slovo.copy).toBeVisible();
    await expect(slovo.fav).toBeVisible();
    expect(await idx(page)).toBe(0);
  });

  test('the same with a pointer: pulling the cover down starts the year', async ({ page }) => {
    const slovo = await openReal(page, at(2027, 1, 1, 12));
    await slovo.tearByDrag();
    await expect(slovo.cover).toHaveCount(0);
    expect(await dateLine(slovo)).toBe('1 января пятница');
  });

  test('today’s sheet stays on: tearing it nudges and says the next one comes tomorrow', async ({ page }) => {
    const slovo = await openReal(page, at(2027, 1, 1, 12));
    await slovo.tearByKey();
    await slovo.tearByKey();
    await expect(slovo.top).toHaveClass(/\bnudge\b/);
    await expect(slovo.hint).toHaveText('следующий листок будет завтра');
    expect(await dateLine(slovo)).toBe('1 января пятница');
    expect(await idx(page)).toBe(0);
  });

  test('after midnight the 2 January sheet can be torn to, without a reload', async ({ page }) => {
    const slovo = await openReal(page, at(2027, 1, 1, 23, 59), { idx: 0 });
    expect(await dateLine(slovo)).toBe('1 января пятница');
    await page.clock.runFor(2 * 60_000);
    await slovo.tearByKey();
    await expect.poll(() => dateLine(slovo)).toBe('2 января суббота');
    expect(await idx(page)).toBe(1);
  });

  test('a first visit on 3 January starts from today’s sheet', async ({ page }) => {
    const slovo = await openReal(page, at(2027, 1, 3, 12));
    await slovo.tearByKey();
    expect(await dateLine(slovo)).toBe('3 января воскресенье');
    expect(await idx(page)).toBe(2);
  });

  test('back after three days: the old sheet is on top, «Сразу к сегодняшнему листку» brings today’s', async ({ page }) => {
    const slovo = await openReal(page, at(2027, 1, 4, 12), { idx: 0 });
    expect(await dateLine(slovo)).toBe('1 января пятница');
    await expect(slovo.catchUp).toBeVisible();
    await slovo.press(slovo.catchUp);
    await expect.poll(() => dateLine(slovo)).toBe('4 января понедельник');
    expect(await idx(page)).toBe(3);
  });

  test('the heart keeps today’s sheet in «Избранное» after a reload', async ({ page }) => {
    const slovo = await openReal(page, at(2027, 1, 1, 12));
    await slovo.tearByKey();
    await slovo.press(slovo.fav);
    await expect(slovo.fav).toHaveAttribute('aria-pressed', 'true');
    expect(await readStorage(page, 'slovo-2027-fav')).toEqual([0]);
    await slovo.reload();
    await slovo.ready();
    await expect(slovo.fav).toHaveAttribute('aria-pressed', 'true');
    await slovo.press(slovo.favs);
    await expect(slovo.favMinis).toHaveCount(1);
  });

  test('«Скопировать фразу» copies something and says «Скопировано», without tearing the sheet', async ({ page, clipboard }) => {
    const slovo = await openReal(page, at(2027, 1, 1, 12));
    await slovo.tearByKey();
    await slovo.press(slovo.copy);
    await expect(slovo.copyMsg).toHaveText('Скопировано');
    expect(((await clipboard.last()) ?? '').trim().length > 0, 'something was copied').toBe(true);
    expect(await dateLine(slovo)).toBe('1 января пятница');
  });

  test('in English the date line and the hint are English', async ({ page }) => {
    const slovo = await openReal(page, at(2027, 1, 1, 12), { lang: 'en' });
    await expect(slovo.cover.locator('.cst')).toHaveText('pull down to begin');
    await slovo.tearByKey();
    expect(await dateLine(slovo)).toBe('1 january friday');
    await slovo.tearByKey();
    await expect(slovo.hint).toHaveText('the next sheet comes tomorrow');
  });

  for (const w of [320, 390, 1280])
    test(`${w} px: with the first sheet on top nothing sticks out sideways`, async ({ page }) => {
      await page.setViewportSize({ width: w, height: w < 400 ? 740 : 800 });
      const slovo = await openReal(page, at(2027, 1, 1, 12));
      await slovo.tearByKey();
      // the torn cover flies off to the side (.fly) and is removed when it is gone; Safari in CI once measured it mid-flight
      await expect(page.locator('#stack .page.fly')).toHaveCount(0, { timeout: 5_000 });
      await slovo.animationsDone();
      expect(await horizontalOverflow(page)).toEqual([]);
    });
});
