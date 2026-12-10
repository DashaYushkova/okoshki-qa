import { test, expect } from '../../src/fixtures/test';
import { readStorage } from '../../src/utils/storage';
import { openStand } from './helpers';

test.describe('Слово дня · languages @i18n', () => {
  test.use({ reducedMotion: 'reduce' });

  test('Russian browser → Russian calendar', async ({ page }) => {
    const slovo = await openStand(page, 5);
    expect(await slovo.htmlLang()).toBe('ru');
    await expect(page).toHaveTitle('Слово дня · 2027 · тест');
    await expect(slovo.langButton('ru')).toHaveClass(/\bon\b/);
  });

  test.describe('English browser', () => {
    test.use({ locale: 'en-US' });
    test('→ English calendar (unlike «Год с собой», this one follows the browser)', async ({ page }) => {
      const slovo = await openStand(page, 5);
      expect(await slovo.htmlLang()).toBe('en');
      await expect(page).toHaveTitle('Word of the Day · 2027 · test');
    });
  });

  test('switching to EN translates the date line, buttons and links', async ({ page }) => {
    const slovo = await openStand(page, 5);
    await slovo.press(slovo.langButton('en'));
    await expect(slovo.date).toHaveText(/^5\s*January\s*Tuesday$/);
    await expect(slovo.back).toHaveAttribute('aria-label', 'Put the sheet back');
    await expect(slovo.sound).toHaveAttribute('aria-label', 'Sound');
    await expect(slovo.style).toHaveAttribute('aria-label', 'Style');
    await expect(slovo.favs).toHaveAttribute('aria-label', 'Favorites'); // a heart only since cb75206
    await expect(slovo.home).toHaveAttribute('href', '../?lang=en'); // the stands' hub /test/ (site 38ce5eb)
    await expect(slovo.home).toContainText('All calendars');
    await expect(page.locator('.bind .name')).toContainText('Word of the Day');
    await expect(slovo.fav).toHaveAttribute('aria-label', 'Add to favorites');
  });

  test('the choice is stored in the shared language key', async ({ page }) => {
    const slovo = await openStand(page, 5);
    await slovo.press(slovo.langButton('en'));
    expect(await readStorage(page, 'god-lang', { stand: true })).toBe('en');
    await slovo.reload();
    expect(await slovo.htmlLang()).toBe('en');
  });

  test('?lang=en wins over a saved Russian choice', async ({ page }) => {
    const slovo = await openStand(page, 5, { lang: 'en', seed: { 'god-lang': 'ru' } });
    expect(await slovo.htmlLang()).toBe('en');
  });

  test('English hints and cover', async ({ page }) => {
    const slovo = await openStand(page, 1, { lang: 'en' });
    await expect(slovo.cover.locator('.ck')).toHaveText('tear-off calendar');
    await expect(slovo.cover.locator('.cs')).toHaveText('365 sheets, one for every day');
    await expect(slovo.cover.locator('.cst')).toHaveText('pull down to begin');
    await expect(slovo.hint).toBeEmpty(); // the cover says it itself (a8741a9)
  });

  test('the English catch-up button', async ({ page }) => {
    const slovo = await openStand(page, 9, { lang: 'en', idx: 2 });
    await expect(slovo.catchUp).toHaveText('Skip to today’s sheet');
  });

  test('switching language while favourites are open re-renders them', async ({ page }) => {
    const slovo = await openStand(page, 9, { seed: { 'slovo-2027-fav': [1] } });
    await slovo.press(slovo.favs);
    await expect(slovo.favMinis.locator('.md')).toHaveText('2 января');
    await page.evaluate(() => (document.querySelector('#lang button[data-l="en"]') as HTMLButtonElement).click());
    await expect(slovo.favMinis.locator('.md')).toHaveText('2 January');
  });

  test('the style sheet is translated', async ({ page }) => {
    const slovo = await openStand(page, 5, { lang: 'en' });
    await slovo.press(slovo.style);
    await expect(slovo.styleSheet.locator('.topt')).toHaveText(['Paper', 'Neon', 'Glass']);
    await expect(slovo.styleSheet.locator('.sub')).toHaveText('how the calendar looks');
  });

  test('a language picked on a ?lang=en page survives a reload: the address follows the switch (fixed 8 Dec 2026)', async ({ page }) => {
    const slovo = await openStand(page, 5, { lang: 'en' });
    await slovo.press(slovo.langButton('ru'));
    await expect(page).toHaveURL(/[?&]lang=ru\b/);
    await slovo.reload();
    expect(await slovo.htmlLang()).toBe('ru');
  });

  test('switching the language adds no ?lang to an address that had none', async ({ page }) => {
    const slovo = await openStand(page, 5);
    await slovo.press(slovo.langButton('en'));
    expect(await slovo.htmlLang()).toBe('en');
    expect(new URL(page.url()).searchParams.has('lang')).toBe(false);
  });
});
