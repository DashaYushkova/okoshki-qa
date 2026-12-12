import { test, expect } from '../../src/fixtures/test';
import { blockVisitCounter } from '../../src/utils/visits';
import { readStorage } from '../../src/utils/storage';
import { jan, openStand } from './helpers';

const CYRILLIC = /[А-Яа-яЁё]/;

test.describe('Год с собой · languages and forms of address @i18n', () => {
  test.use({ reducedMotion: 'reduce' });

  test('Russian is the default, whatever the browser language', async ({ page, browser }) => {
    void page;
    const ctx = await browser.newContext({ locale: 'en-US', timezoneId: 'Asia/Tbilisi' });
    await blockVisitCounter(ctx);
    const p = await ctx.newPage();
    const god = await openStand(p, 3);
    expect(await god.htmlLang()).toBe('ru');
    await ctx.close();
  });

  test('?lang=en opens the English calendar and remembers it', async ({ page }) => {
    const god = await openStand(page, 3, { lang: 'en' });
    expect(await god.htmlLang()).toBe('en');
    await expect(page).toHaveTitle('A Year With Yourself · test');
    await expect(god.h1).toHaveText('A Year With Yourself');
    expect(await readStorage(page, 'god-lang', { stand: true })).toBe('en');
  });

  test('the switch translates months, weekdays, counters and labels', async ({ page }) => {
    const god = await openStand(page, 3);
    await god.langButton('en').click();
    await expect(god.monthName).toHaveText('January');
    await expect(god.weekdays).toHaveText(['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']);
    await expect(god.monthTabs.first()).toHaveText('Jan');
    await expect(god.door(jan(3))).toHaveAttribute('aria-label', 'Open the window for January 3');
    await expect(god.door(jan(4))).toHaveAttribute('aria-label', 'Window for January 4, still locked');
    await expect(page.locator('.prog')).toContainText('Windows opened: 0 of 365');
    await expect(god.bookOpen).toHaveText('The book is empty for now');
    await expect(god.reminder).toHaveText('Download the reminder');
    await expect(god.home).toHaveText('All calendars');
  });

  test('the English page has no Russian left in it', async ({ page }) => {
    const god = await openStand(page, 3, { lang: 'en' });
    // the stand's own date panel (#gStand, test tooling) is Russian on purpose; the calendar must not be
    await page.evaluate(() => { const p = document.getElementById('gStand'); if (p) p.style.display = 'none'; });
    const lines = (await god.visibleText()).split('\n').filter((l) => CYRILLIC.test(l) && !/Тестовый стенд/.test(l));
    expect(lines).toEqual([]);
  });

  test('switching language rewrites the install manifest and home-screen title', async ({ page }) => {
    const god = await openStand(page, 3);
    await expect(page.locator('#mf')).toHaveAttribute('href', 'manifest.webmanifest');
    await god.langButton('en').click();
    await expect(page.locator('#mf')).toHaveAttribute('href', 'manifest-en.webmanifest');
    await expect(page.locator('#aTitle')).toHaveAttribute('content', 'A Year With Yourself');
  });

  test('answers and opened windows survive a language switch', async ({ page }) => {
    const god = await openStand(page, 3);
    await god.openDoor(jan(3));
    await god.answer('ответ до переключения');
    await god.closeSheet();
    await god.langButton('en').click();
    await expect(god.answered).toHaveText('1');
    await expect(god.door(jan(3))).toHaveClass(/\bans\b/);
    await god.openDoor(jan(3));
    await expect(page.locator('#sheet textarea, #sheet input[type=text]').first()).toHaveValue('ответ до переключения');
  });

  test('the open window covers the switch, so the language cannot change mid-answer', async ({ page }) => {
    const god = await openStand(page, 3);
    await god.openDoor(jan(3));
    await expect(god.langButton('en')).not.toBeInViewport({ ratio: 1 }).catch(() => {});
    const covered = await god.langButton('en').evaluate((b) => {
      const r = b.getBoundingClientRect();
      return document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)?.closest('#veil') !== null;
    });
    expect(covered).toBe(true);
  });

  test('a ?lang link is rewritten when switching so it can be shared', async ({ page }) => {
    const god = await openStand(page, 3, { lang: 'ru' });
    await god.langButton('en').click();
    await expect(page).toHaveURL(/\?lang=en$/);
  });

  test('locked-window messages are translated', async ({ page }) => {
    const god = await openStand(page, 3, { lang: 'en' });
    await god.door(jan(8)).click();
    await expect(god.toast).toContainText('This window opens on January 8.');
  });

  test('the stand keeps its language apart from the real calendars', async ({ page }) => {
    await openStand(page, 3, { lang: 'en' });
    expect(await readStorage(page, 'god-lang')).toBeNull();
  });

  test.describe('she / he (Она / Он)', () => {
    test('Russian texts default to the feminine form', async ({ page }) => {
      const god = await openStand(page, 2);
      await expect(god.gender('f')).toHaveAttribute('aria-pressed', 'true');
      await expect(page.locator('.lead').nth(1)).toContainText('как ты прожила этот год');
    });

    test('«Он» switches every gendered text to the masculine form and is remembered', async ({ page }) => {
      const god = await openStand(page, 2);
      await god.gender('m').click();
      await expect(god.gender('m')).toHaveAttribute('aria-pressed', 'true');
      await expect(god.gender('f')).toHaveAttribute('aria-pressed', 'false');
      await expect(page.locator('.lead').nth(1)).toContainText('как ты прожил этот год');
      expect(await readStorage(page, 'god-g', { stand: true })).toBe('m');
      await god.reload();
      await expect(page.locator('.lead').nth(1)).toContainText('как ты прожил этот год');
    });

    test('no unresolved {a|b} template is ever shown', async ({ page }) => {
      const god = await openStand(page, 7);
      for (const g of ['f', 'm'] as const) {
        await god.gender(g).click();
        expect(await god.visibleText()).not.toMatch(/\{[^{}]*\|[^{}]*\}/);
      }
    });

    test('the Она / Он switch needs no caption: its group is named for screen readers only', async ({ page }) => {
      const god = await openStand(page, 2);
      await expect(page.getByRole('group', { name: 'Обращаться ко мне' })).toBeVisible();
      await expect(god.whoRow).toHaveText('ОнаОн');
    });

    // Since 8 Dec 2026 (fe6f241) every calendar puts RU / EN first and Она / Он after it
    test('in the header RU / EN comes first and Она / Он right after it, both on the left', async ({ page }) => {
      await openStand(page, 2);
      const who = page.getByRole('group', { name: 'Обращаться ко мне' });
      const lang = page.getByRole('group', { name: /^(Язык|Language)$/ });
      const w = (await who.boundingBox())!, l = (await lang.boundingBox())!;
      expect(l.x + l.width).toBeLessThanOrEqual(w.x);
      expect(w.x - (l.x + l.width), 'the two switches sit next to each other').toBeLessThanOrEqual(24);
      expect(l.x).toBeLessThan(page.viewportSize()!.width / 2);
      // screen readers and Tab meet them in the same order
      expect(await lang.evaluate((a, b) => !!(a.compareDocumentPosition(b!) & Node.DOCUMENT_POSITION_FOLLOWING), await who.elementHandle())).toBe(true);
    });

    test('Tab goes through RU, EN, then Она, Он', async ({ page }) => {
      const god = await openStand(page, 2);
      await god.langButton('ru').focus();
      const order: string[] = [];
      for (let i = 0; i < 3; i++) {
        await page.keyboard.press('Tab');
        order.push(await page.evaluate(() => { const b = document.activeElement as HTMLElement; return b.dataset.g ?? b.dataset.l ?? b.id ?? b.tagName; }));
      }
      expect(order).toEqual(['en', 'f', 'm']);
    });

    test('in English RU / EN stays where it was, Она / Он is hidden', async ({ page }) => {
      const god = await openStand(page, 2);
      const x = (await page.getByRole('group', { name: /^(Язык|Language)$/ }).boundingBox())!.x;
      await god.langButton('en').click();
      await expect(god.whoRow).toBeHidden();
      const l = (await page.getByRole('group', { name: /^(Язык|Language)$/ }).boundingBox())!;
      expect(Math.abs(l.x - x)).toBeLessThanOrEqual(2);
    });

    test('the switch is hidden in English, which has no gendered forms', async ({ page }) => {
      const god = await openStand(page, 2);
      await expect(god.whoRow).toBeVisible();
      await god.langButton('en').click();
      await expect(god.whoRow).toBeHidden();
    });
  });

  test('the privacy list says visits are counted only anonymously, in both languages', async ({ page }) => {
    const god = await openStand(page, 3);
    const priv = page.locator('ul[data-i="priv"]');
    await expect(priv).toContainText('посещения считаются только анонимно.');
    await expect(priv).toContainText('шрифты Google Fonts и анонимный счётчик посещений Cloudflare');
    await expect(priv).not.toContainText('Web Analytics');
    await god.langButton('en').click();
    await expect(priv).toContainText('visits are counted only anonymously.');
    await expect(priv).not.toContainText('Web Analytics');
    await expect(priv).not.toContainText('no analytics');
  });

  test('/god-s-soboy/en/ redirects to the English calendar and keeps the #hash', async ({ page }) => {
    await page.goto('/god-s-soboy/en/#today');
    await page.waitForURL(/\/god-s-soboy\/\?lang=en#today$/);
    expect(await page.locator('html').getAttribute('lang')).toBe('en');
  });

  test('a language picked on the page survives a reload of a ?lang=en address (the address follows the switch)', async ({ page }) => {
    const god = await openStand(page, 3, { lang: 'en' });
    await god.langButton('ru').click();
    await expect(page).toHaveURL(/lang=ru/);
    await god.reload();
    expect(await god.htmlLang()).toBe('ru');
  });
});
