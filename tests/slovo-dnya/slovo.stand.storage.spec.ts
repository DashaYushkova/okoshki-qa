import { test, expect } from '../../src/fixtures/test';
import { readStorage } from '../../src/utils/storage';
import { openStand } from './helpers';

/** A browser that can’t save, and the calendar open in two tabs at once. */
const NOSAVE_RU = 'Этот браузер не даёт сохранять: избранное и оторванные листки пропадут после перезагрузки';
const NOSAVE_EN = 'This browser won’t let the page save: favorites and torn-off sheets will be lost after a reload';

/** Storage whose writes fail while window.__failSave is true: the warning must come and go. */
async function flakyStorage(page: import('@playwright/test').Page) {
  await page.addInitScript(() => {
    const w = window as unknown as { __failSave: boolean };
    w.__failSave = true;
    const set = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k: string, v: string) {
      if (w.__failSave) throw new DOMException('The quota has been exceeded.', 'QuotaExceededError');
      return set.call(this, k, v);
    };
  });
}

test.describe('Слово дня · when the browser can’t save @e2e', () => {
  test.use({ reducedMotion: 'reduce' });

  for (const how of ['blocked', 'full'] as const) {
    test(`storage ${how}: sheets tear and the heart works for this visit`, async ({ page }) => {
      const slovo = await openStand(page, 6, { storage: how });
      await expect(slovo.date).toHaveText(/^6\s*января/);
      await slovo.press(slovo.back); // put yesterday's sheet back, then tear it off again
      await expect(slovo.date).toHaveText(/^5\s*января/);
      await slovo.tearByKey();
      await expect(slovo.date).toHaveText(/^6\s*января/);
      await slovo.press(slovo.fav);
      await expect(slovo.fav).toHaveAttribute('aria-pressed', 'true');
      await expect(slovo.favCount).toHaveText('1');
    });

    test(`storage ${how}: an English link (?lang=en) opens the English calendar`, async ({ page }) => {
      const slovo = await openStand(page, 6, { storage: how, lang: 'en' });
      await expect(slovo.langButton('en')).toHaveClass(/\bon\b/);
      await expect(page).toHaveTitle('Word of the Day · 2027 · test');
    });
  }

  for (const how of ['blocked', 'full'] as const) {
    test(`storage ${how}: the heart warns that favourites can’t be kept (fixed 8 Dec 2026)`, async ({ page }) => {
      const slovo = await openStand(page, 6, { storage: how });
      await slovo.press(slovo.fav);
      await expect(page.locator('#nosave')).toHaveAttribute('role', 'alert');
      await expect(page.locator('#nosave')).toHaveText(NOSAVE_RU);
    });
  }

  test('the warning in English', async ({ page }) => {
    const slovo = await openStand(page, 6, { storage: 'full', lang: 'en' });
    await slovo.press(slovo.fav);
    await expect(page.locator('#nosave')).toHaveText(NOSAVE_EN);
  });

  test('no warning while saving works', async ({ page }) => {
    const slovo = await openStand(page, 6);
    await slovo.press(slovo.fav);
    await expect(slovo.favCount).toHaveText('1');
    await expect(page.locator('#nosave')).toBeHidden();
  });

  test('the warning goes away after the first save that works', async ({ page }) => {
    await flakyStorage(page);
    const slovo = await openStand(page, 6);
    await slovo.press(slovo.fav);
    await expect(page.locator('#nosave')).toBeVisible();
    await page.evaluate(() => { (window as unknown as { __failSave: boolean }).__failSave = false; });
    await slovo.press(slovo.fav); // un-heart: this write goes through
    await expect(page.locator('#nosave')).toBeHidden();
  });
});

test.describe('Слово дня · open in two tabs @e2e', () => {
  test.use({ reducedMotion: 'reduce' });

  test('a tab opened later sees the favourites of the first one', async ({ page, context }) => {
    const a = await openStand(page, 6, { idx: 1 });
    await a.press(a.fav);
    const b = await openStand(await context.newPage(), 6);
    await expect(b.favCount).toHaveText('1');
  });

  test('favourites added in two open tabs are both kept (fixed 8 Dec 2026)', async ({ page, context }) => {
    const a = await openStand(page, 6);
    const b = await openStand(await context.newPage(), 6);
    await b.press(b.back); // the other tab looks at yesterday's sheet
    await expect(b.date).toHaveText(/^5\s*января/);
    await a.press(a.fav);
    await b.press(b.fav);
    await expect.poll(async () => ((await readStorage<number[]>(page, 'slovo-2027-fav', { stand: true })) ?? []).sort()).toEqual([4, 5]);
    await a.reload();
    await expect(a.favCount).toHaveText('2');
  });

  test('a heart pressed in one tab shows in the other one right away: counter and sheet', async ({ page, context }) => {
    const a = await openStand(page, 6);
    const b = await openStand(await context.newPage(), 6);
    await a.press(a.fav);
    await expect(b.favCount).toHaveText('1');
    await expect(b.fav).toHaveAttribute('aria-pressed', 'true');
    await a.press(a.fav);
    await expect(b.favCount).toBeEmpty();
    await expect(b.fav).toHaveAttribute('aria-pressed', 'false');
  });
});
