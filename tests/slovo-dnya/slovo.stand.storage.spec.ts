import { test, expect } from '../../src/fixtures/test';
import { readStorage } from '../../src/utils/storage';
import { openStand } from './helpers';

/** A browser that can’t save, and the calendar open in two tabs at once. */
const CANT_SAVE = /не даёт сохранять|не удалось сохранить|не получилось сохранить|не сохраня|не сохранится|can’t save|can't save|won’t let the page save|not saved|couldn’t save|couldn't save/i;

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

  test('known issue: storage full: the heart says the favourite can’t be kept', async ({ page }) => {
    test.fail(true, 'the write fails silently: the heart lights up and the favourite is gone after a reload, with no word about it («Год с собой» warns in this case)');
    const slovo = await openStand(page, 6, { storage: 'full' });
    await slovo.press(slovo.fav);
    await expect(page.locator('body')).toContainText(CANT_SAVE, { timeout: 3000 });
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

  test('known issue: favourites added in two open tabs are both kept', async ({ page, context }) => {
    test.fail(true, 'each tab keeps its own list and saves it whole: the last tab to save drops the other tab’s favourite');
    const a = await openStand(page, 6, { idx: 1 });
    const b = await openStand(await context.newPage(), 6, { idx: 2 });
    await a.press(a.fav);
    await b.press(b.fav);
    expect(((await readStorage<number[]>(page, 'slovo-2027-fav', { stand: true })) ?? []).length).toBe(2);
    await a.reload();
    await expect(a.favCount).toHaveText('2');
  });
});
