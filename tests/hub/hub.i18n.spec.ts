import { test, expect } from '../../src/fixtures/test';
import { release } from '../../src/utils/release';
import { HubPage } from '../../src/pages/HubPage';
import { at } from '../../src/utils/dates';
import { readStorage, seedStorage } from '../../src/utils/storage';

const CYRILLIC = /[А-Яа-яЁё]/;

test.describe('Hub · languages @i18n', () => {
  test.beforeEach(async ({ page }) => {
    await page.clock.install({ time: at(2026, 12, 10) });
  });

  test.describe('first visit picks the language from the browser', () => {
    test.use({ locale: 'ru-RU' });
    test('Russian browser → Russian page', async ({ page }) => {
      const hub = new HubPage(page);
      await hub.open();
      expect(await hub.htmlLang()).toBe('ru');
      await expect(hub.langButton('ru')).toHaveAttribute('aria-pressed', 'true');
      await expect(hub.langButton('en')).toHaveAttribute('aria-pressed', 'false');
    });
  });

  for (const locale of ['en-US', 'en-GB', 'de-DE', 'ka-GE']) {
    test.describe(`browser in ${locale}`, () => {
      test.use({ locale });
      test(`${locale} browser → English page`, async ({ page }) => {
        const hub = new HubPage(page);
        await hub.open();
        expect(await hub.htmlLang()).toBe('en');
        await expect(hub.h1).toHaveText('Calendars for reflection');
      });
    });
  }

  test.describe('a Russian speaker whose second language is English', () => {
    test.use({ locale: 'en-US', extraHTTPHeaders: { 'Accept-Language': 'en-US,ru;q=0.8' } });
    test('any Russian in navigator.languages keeps Russian', async ({ page }) => {
      await page.addInitScript(() => Object.defineProperty(navigator, 'languages', { get: () => ['en-US', 'ru-RU'] }));
      const hub = new HubPage(page);
      await hub.open();
      expect(await hub.htmlLang()).toBe('ru');
    });
  });

  test('?lang=en wins over a Russian browser', async ({ page }) => {
    const hub = new HubPage(page);
    await hub.open({ lang: 'en' });
    expect(await hub.htmlLang()).toBe('en');
    await expect(page).toHaveTitle('Okoshki · Calendars for reflection');
  });

  test('?lang=ru wins over a saved English choice', async ({ page }) => {
    await seedStorage(page, { 'god-lang': 'en' });
    const hub = new HubPage(page);
    await hub.open({ lang: 'ru' });
    expect(await hub.htmlLang()).toBe('ru');
  });

  test('an unknown ?lang value is ignored', async ({ page }) => {
    const hub = new HubPage(page);
    await hub.open({ query: 'lang=de' });
    expect(await hub.htmlLang()).toBe('ru');
  });

  test('a saved choice wins over the browser language', async ({ page }) => {
    await seedStorage(page, { 'god-lang': 'en' });
    const hub = new HubPage(page);
    await hub.open();
    expect(await hub.htmlLang()).toBe('en');
  });

  test('switching to EN translates the page in place', async ({ page }) => {
    const hub = new HubPage(page);
    await hub.open();
    await hub.switchTo('en');
    expect(await hub.htmlLang()).toBe('en');
    await expect(page).toHaveTitle('Okoshki · Calendars for reflection');
    await expect(hub.h1).toHaveText('Calendars for reflection');
    await expect(hub.langButton('en')).toHaveAttribute('aria-pressed', 'true');
    await expect(hub.langButton('ru')).toHaveAttribute('aria-pressed', 'false');
    if ((await release()).nextHub) {
      // the next main page: the section headings are English (no Cyrillic left)
      const heads = await page.locator('#rows section.row:visible > h2').allInnerTexts();
      expect(heads.length).toBeGreaterThan(0);
      for (const h of heads) expect(h, 'a section heading in English').not.toMatch(/[а-яё]/i);
    } else await expect(hub.calendars).toHaveAttribute('aria-label', 'Calendars');
    await expect(hub.soon.locator('h2')).toHaveText('Coming soon');
    await expect(hub.copyButtons).toHaveText(['Copy', 'Copy', 'Copy']);
  });

  test('switching back to RU restores every Russian text', async ({ page }) => {
    const hub = new HubPage(page);
    await hub.open();
    const before = await page.locator('main').innerText();
    await hub.switchTo('en');
    await hub.switchTo('ru');
    await expect(hub.h1).toHaveText('Календари для рефлексии');
    await expect(page).toHaveTitle('Okoshki · Календари для рефлексии');
    expect(await page.locator('main').innerText()).toBe(before);
  });

  test('the choice is saved and shared with the calendars (key god-lang)', async ({ page }) => {
    const hub = new HubPage(page);
    await hub.open();
    await hub.switchTo('en');
    expect(await readStorage(page, 'god-lang')).toBe('en');
    await hub.reload();
    expect(await hub.htmlLang()).toBe('en');
  });

  test('clicking the active language does nothing', async ({ page }) => {
    const hub = new HubPage(page);
    await hub.open();
    await hub.switchTo('ru');
    expect(await readStorage(page, 'god-lang')).toBeNull();
  });

  test('«Итоги года» is on both pages: itogi/ in Russian, itogi/?lang=en in English', async ({ page }) => {
    // a December day: the next main page shows «Итоги» only from December to 10 January
    await page.clock.install({ time: at(2026, 12, 20) });
    const cards = (await release()).nextHub ? 5 : 4; // with «Одна привычка» on the next main page
    const hub = new HubPage(page);
    await hub.open();
    await expect(hub.itogi).toBeVisible();
    await expect(hub.itogi).toHaveAttribute('href', 'itogi/');
    await expect(hub.itogi).toContainText('Итоги года');
    await hub.switchTo('en');
    await expect(hub.itogi).toBeVisible();
    await expect(hub.itogi).toHaveAttribute('href', 'itogi/?lang=en');
    await expect(hub.itogi).toContainText('Year in Review');
    await expect(hub.itogi).not.toContainText(/In Russian only/i);
    await expect(hub.cards.filter({ visible: true })).toHaveCount(cards);
  });

  test('the English hub opened directly also shows «Year in Review»', async ({ page }) => {
    await page.clock.install({ time: at(2026, 12, 20) });
    const hub = new HubPage(page);
    await hub.open({ lang: 'en' });
    await expect(hub.itogi).toBeVisible();
    await expect(hub.itogi).toHaveAttribute('href', 'itogi/?lang=en');
    await expect(hub.cards.filter({ visible: true })).toHaveCount((await release()).nextHub ? 5 : 4);
  });

  test('calendar links carry the chosen language', async ({ page }) => {
    const hub = new HubPage(page);
    await hub.open();
    await expect(hub.god).toHaveAttribute('href', 'god-s-soboy/?lang=ru');
    await expect(hub.slovo).toHaveAttribute('href', 'slovo-dnya/?lang=ru');
    await hub.switchTo('en');
    await expect(hub.god).toHaveAttribute('href', 'god-s-soboy/?lang=en');
    await expect(hub.slovo).toHaveAttribute('href', 'slovo-dnya/?lang=en');
  });

  test('the «Слово дня» card picture and its alt text switch language', async ({ page }) => {
    const hub = new HubPage(page);
    await hub.open();
    await expect(hub.picSlovo).toHaveAttribute('aria-label', 'Отрывной календарь «Слово дня» 2027 висит у окна');
    expect(await hub.picSlovo.evaluate((e) => getComputedStyle(e).backgroundImage)).toContain('slovo-card-ru.jpg');
    await hub.switchTo('en');
    await expect(hub.picSlovo).toHaveAttribute('aria-label', 'The Word of the Day tear-off calendar for 2027 hanging by a window');
    expect(await hub.picSlovo.evaluate((e) => getComputedStyle(e).backgroundImage)).toContain('slovo-card-en.jpg');
  });

  test('no Russian text is left on the English page', async ({ page }) => {
    const hub = new HubPage(page);
    await hub.open({ lang: 'en' });
    const lines = (await page.locator('main').innerText()).split('\n').filter((l) => CYRILLIC.test(l));
    expect(lines).toEqual([]);
  });

  test('no English UI text is left on the Russian page', async ({ page }) => {
    const hub = new HubPage(page);
    await hub.open({ lang: 'ru' });
    const text = await page.locator('main').innerText();
    for (const en of ['Open calendar', 'Coming soon', 'Personal data', 'About the author', 'Copy', 'Support the project']) expect(text).not.toContain(en);
  });

  test('every translatable element gets a non-empty English text', async ({ page }) => {
    const hub = new HubPage(page);
    await hub.open({ lang: 'en' });
    const empty = await page.$$eval('[data-t]', (els) => els.filter((e) => !e.textContent?.trim() || /undefined|null/.test(e.innerHTML)).map((e) => (e as HTMLElement).dataset.t));
    expect(empty).toEqual([]);
  });

  test('/en/ redirects to the English hub', async ({ page }) => {
    await page.goto('/en/');
    await page.waitForURL(/\/\?lang=en$/);
    expect(await page.locator('html').getAttribute('lang')).toBe('en');
    await expect(page.locator('h1')).toHaveText('Calendars for reflection');
  });

  test('a language picked on a ?lang=en page survives a reload: the address follows the switch (fixed 8 Dec 2026)', async ({ page }) => {
    const hub = new HubPage(page);
    await hub.open({ lang: 'en' });
    await hub.switchTo('ru');
    await expect(page).toHaveURL(/[?&]lang=ru\b/);
    await hub.reload();
    expect(await hub.htmlLang()).toBe('ru');
  });

  test('switching the language adds no ?lang to an address that had none', async ({ page }) => {
    const hub = new HubPage(page);
    await hub.open();
    await hub.switchTo('en');
    expect(new URL(page.url()).searchParams.has('lang')).toBe(false);
  });
});
