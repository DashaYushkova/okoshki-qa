import { test, expect } from '../../src/fixtures/test';
import { ROUTES } from '../../src/data/routes';
import { HubPage } from '../../src/pages/HubPage';
import { readStorage } from '../../src/utils/storage';
import { openStand } from './helpers';

/** «Избранное»: keep the warmest sheets to read again. */
test.describe('Слово дня · favourites @e2e', () => {
  test.use({ reducedMotion: 'reduce' });

  test('the heart saves today’s sheet and shows a counter', async ({ page }) => {
    const slovo = await openStand(page, 5);
    await expect(slovo.fav).toHaveAttribute('aria-pressed', 'false');
    await expect(slovo.fav).toHaveAttribute('aria-label', 'В избранное');
    await expect(slovo.favCount).toBeEmpty();
    await slovo.press(slovo.fav);
    await expect(slovo.fav).toHaveAttribute('aria-pressed', 'true');
    await expect(slovo.fav).toHaveClass(/\bon\b/);
    await expect(slovo.favCount).toHaveText('1');
    expect(await readStorage(page, 'slovo-2027-fav', { stand: true })).toEqual([4]);
  });

  test('pressing the heart again removes it', async ({ page }) => {
    const slovo = await openStand(page, 5);
    await slovo.press(slovo.fav);
    await slovo.press(slovo.fav);
    await expect(slovo.fav).toHaveAttribute('aria-pressed', 'false');
    await expect(slovo.favCount).toBeEmpty();
    expect(await readStorage(page, 'slovo-2027-fav', { stand: true })).toEqual([]);
  });

  test('pressing the heart never tears the sheet', async ({ page }) => {
    const slovo = await openStand(page, 5, { idx: 2 });
    await slovo.press(slovo.fav);
    expect(await slovo.topIndex()).toBe(2);
  });

  test('favourites from several days add up and survive a reload', async ({ page }) => {
    const slovo = await openStand(page, 6, { idx: 1 });
    for (let i = 0; i < 3; i++) {
      await slovo.press(slovo.fav);
      await slovo.tearByKey();
    }
    await expect(slovo.favCount).toHaveText('3');
    await slovo.reload();
    await expect(slovo.favCount).toHaveText('3');
    await slovo.press(slovo.back);
    await expect(slovo.fav).toHaveAttribute('aria-pressed', 'true');
  });

  test('the favourites sheet explains how to add one while empty', async ({ page }) => {
    const slovo = await openStand(page, 5);
    await slovo.press(slovo.favs);
    await expect(slovo.favSheet).toHaveClass(/\bon\b/);
    await expect(slovo.favEmpty).toContainText('на листке,');
    await expect(slovo.favEmpty).toContainText('и он сохранится здесь');
    await expect(slovo.favEmpty.locator('svg')).toHaveCount(1);
  });

  test('saved sheets are listed as minis in date order', async ({ page }) => {
    const slovo = await openStand(page, 9, { seed: { 'slovo-2027-fav': [7, 1, 4] } });
    await slovo.press(slovo.favs);
    await expect(page.locator('#favsub')).toHaveText('листки, которые хочется перечитать');
    await expect(slovo.favMinis).toHaveCount(3);
    await expect(slovo.favMinis.locator('.md')).toHaveText(['2 января', '5 января', '8 января']);
  });

  test('a mini opens the full sheet; «Назад» returns to the list', async ({ page }) => {
    const slovo = await openStand(page, 9, { seed: { 'slovo-2027-fav': [3] } });
    await slovo.press(slovo.favs);
    await slovo.press(slovo.favMinis.first());
    await expect(slovo.view).toHaveClass(/\bon\b/);
    await expect(slovo.viewPage.locator('.date .n')).toHaveText('4');
    await expect(slovo.viewPage.locator('button.fav')).toHaveCount(0);
    await expect(slovo.unfav).toHaveText('Убрать из избранного');
    await slovo.press(slovo.viewBack);
    await expect(slovo.favSheet).toHaveClass(/\bon\b/);
  });

  test('a sheet can be removed and restored from its full view', async ({ page }) => {
    const slovo = await openStand(page, 9, { seed: { 'slovo-2027-fav': [3, 5] } });
    await slovo.press(slovo.favs);
    await slovo.press(slovo.favMinis.first());
    await slovo.press(slovo.unfav);
    await expect(slovo.unfav).toHaveText('Вернуть в избранное');
    await expect(slovo.favCount).toHaveText('1');
    await slovo.press(slovo.unfav);
    await expect(slovo.unfav).toHaveText('Убрать из избранного');
    await expect(slovo.favCount).toHaveText('2');
  });

  test('«Убрать» takes the sheet out of the saved favourites, «Вернуть» puts it back in date order', async ({ page }) => {
    const slovo = await openStand(page, 9, { seed: { 'slovo-2027-fav': [3, 5] } });
    await slovo.press(slovo.favs);
    await slovo.press(slovo.favMinis.first());
    await slovo.press(slovo.unfav);
    const saved = async () => [...((await readStorage(page, 'slovo-2027-fav', { stand: true })) as number[])].sort((a, b) => a - b);
    await expect.poll(saved).toEqual([5]);
    await slovo.press(slovo.unfav);
    await expect.poll(saved).toEqual([3, 5]);
    await slovo.press(slovo.viewBack);
    await expect(slovo.favMinis.locator('.md')).toHaveText(['4 января', '6 января']);
  });

  test('a sheet taken out stays out after «Назад» and after a reload', async ({ page }) => {
    const slovo = await openStand(page, 9, { seed: { 'slovo-2027-fav': [3, 5] } });
    await slovo.press(slovo.favs);
    await slovo.press(slovo.favMinis.first());
    await slovo.press(slovo.unfav);
    await slovo.press(slovo.viewBack);
    await expect(slovo.favMinis.locator('.md')).toHaveText(['6 января']);
    await page.reload();
    await expect(slovo.favCount).toHaveText('1');
    expect(await readStorage(page, 'slovo-2027-fav', { stand: true })).toEqual([5]);
  });

  test('putting today’s sheet back lights its heart again', async ({ page }) => {
    const slovo = await openStand(page, 5);
    await slovo.press(slovo.fav);
    await slovo.press(slovo.favs);
    await slovo.press(slovo.favMinis.first());
    await slovo.press(slovo.unfav);
    await slovo.press(slovo.unfav);
    await slovo.press(slovo.viewBack);
    await slovo.press(slovo.favClose);
    await expect(slovo.fav).toHaveClass(/\bon\b/);
    await expect(slovo.favCount).toHaveText('1');
  });

  test('EN: «Remove from favorites» and «Add back to favorites»', async ({ page }) => {
    const slovo = await openStand(page, 9, { lang: 'en', seed: { 'slovo-2027-fav': [3] } });
    await slovo.press(slovo.favs);
    await slovo.press(slovo.favMinis.first());
    await expect(slovo.unfav).toHaveText('Remove from favorites');
    await slovo.press(slovo.unfav);
    await expect(slovo.unfav).toHaveText('Add back to favorites');
  });

  test('removing today’s sheet from the list also clears its heart', async ({ page }) => {
    const slovo = await openStand(page, 5);
    await slovo.press(slovo.fav);
    await slovo.press(slovo.favs);
    await slovo.press(slovo.favMinis.first());
    await slovo.press(slovo.unfav);
    await slovo.press(slovo.viewBack);
    await slovo.press(slovo.favClose);
    await expect(slovo.fav).not.toHaveClass(/\bon\b/);
  });

  test('the favourites sheet closes with its button and the backdrop', async ({ page }) => {
    const slovo = await openStand(page, 5);
    await slovo.press(slovo.favs);
    await slovo.press(slovo.favClose);
    await expect(slovo.favSheet).not.toHaveClass(/\bon\b/);
    await slovo.press(slovo.favs);
    await slovo.press(page.locator('#sheet .bg'), { position: { x: 5, y: 5 } });
    await expect(slovo.favSheet).not.toHaveClass(/\bon\b/);
  });

  test('keys are ignored while a sheet is open (no accidental tearing)', async ({ page }) => {
    const slovo = await openStand(page, 5, { idx: 2 });
    await slovo.press(slovo.favs);
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('ArrowLeft');
    expect(await slovo.topIndex()).toBe(2);
  });

  test('stand favourites never show up on the real hub', async ({ page }) => {
    const slovo = await openStand(page, 5);
    await slovo.press(slovo.fav);
    const hub = new HubPage(page);
    await page.goto(ROUTES.hub);
    // since the release of 9 Dec 2026 (site 75e1982) the card shows a hint when the real favourites are empty
    await expect(hub.mineSlovo).toHaveClass(/\bhint\b/);
    await expect(hub.mineSlovo).not.toContainText(/В избранном|in your favorites/);
  });
});
