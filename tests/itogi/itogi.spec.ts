import { test, expect } from '../../src/fixtures/test';
import { BASE_URL, ITOGI_URL } from '../../src/config/env';
import { DECLARED_ANALYTICS, isDeclaredAnalytics } from '../../src/data/known-issues';
import { GOOGLE_FONTS } from '../../src/data/routes';
import { axeViolations } from '../../src/utils/a11y';
import { at } from '../../src/utils/dates';
import { captureDownload } from '../../src/utils/files';
import { horizontalOverflow, settle, smallTapTargets } from '../../src/utils/layout';
import { storageKeys } from '../../src/utils/storage';
import { doorStates, openItogi, SPOILER_SAFE } from './helpers';

test.use({ ...SPOILER_SAFE, reducedMotion: 'reduce' });

test.describe('Итоги года · read-only, spoiler-safe @e2e', () => {
  test('opens as «Итоги 2026» in Russian with 31 windows @smoke', async ({ page }) => {
    const it = await openItogi(page, at(2026, 12, 7));
    await expect(page).toHaveTitle('Итоги 2026');
    await expect(it.h1).toHaveText('Итоги 2026');
    expect(await it.htmlLang()).toBe('ru');
    await expect(it.doors).toHaveCount(31);
    await expect(it.ticks).toHaveCount(31);
  });

  test('links back to the hub with all the calendars', async ({ page }) => {
    await openItogi(page, at(2026, 12, 7));
    expect(await page.locator('a.home').evaluate((a) => (a as HTMLAnchorElement).href)).toBe(`${new URL(ITOGI_URL).origin}/`);
  });

  test('opening «Итоги» keeps the other calendars’ offline copies @pwa', async ({ page, browserName }) => {
    test.skip(browserName !== 'chromium', 'service worker checks run in Chromium');
    test.skip(new URL(ITOGI_URL).origin !== new URL(BASE_URL).origin, 'only matters when «Итоги» shares okoshki.space');
    // All calendars share one cache storage. Another calendar (its placeholder stand) caches its files first…
    await page.goto(`${BASE_URL}/test/slovo-dnya/`);
    await page.evaluate(() => navigator.serviceWorker.ready);
    const slovoCaches = () => page.evaluate(async () => (await caches.keys()).filter((k) => k.startsWith('test-slovo-')).length);
    await expect.poll(slovoCaches).toBeGreaterThan(0);
    // …then «Итоги» installs and activates its own worker (window state is never read).
    await openItogi(page, at(2026, 11, 20));
    await page.evaluate(() => navigator.serviceWorker.ready);
    await expect.poll(() => page.evaluate(async () => (await navigator.serviceWorker.getRegistration())?.active?.state)).toBe('activated');
    await expect.poll(() => page.evaluate(async () => (await caches.keys()).some((k) => k.startsWith('itogi-')))).toBe(true);
    expect(await slovoCaches(), 'the other calendar still works offline').toBeGreaterThan(0);
  });

  test('before December every window is locked', async ({ page }) => {
    await openItogi(page, at(2026, 11, 20));
    expect(await doorStates(page)).toBe('L'.repeat(31));
  });

  for (let day = 1; day <= 31; day++) {
    test(`on ${day} December ${day} window(s) can be opened and today is marked`, async ({ page }) => {
      await openItogi(page, at(2026, 12, day));
      expect(await doorStates(page)).toBe('A'.repeat(day - 1) + 'T' + 'L'.repeat(31 - day));
    });
  }

  test('a locked window keeps its label free of the question', async ({ page }) => {
    const it = await openItogi(page, at(2026, 12, 7));
    await expect(it.door(20)).toHaveAttribute('aria-label', 'Окно 20, откроется 20 декабря');
    await expect(it.door(7)).toHaveAttribute('aria-label', 'Открыть окно 7');
  });

  test('knocking on a locked window shakes it and says when it opens', async ({ page }) => {
    const it = await openItogi(page, at(2026, 12, 7));
    await it.door(15).click();
    await expect(it.door(15)).toHaveClass(/\bshake\b/);
    await expect(it.toast).toContainText('Окно 15 откроется 15 декабря.');
    await expect(it.veil).not.toHaveClass(/\bon\b/);
    await expect(it.opened).toHaveText('0');
  });

  // site dfe4269 (Dasha, 10 Dec 2026, 20:58), in production since 15d8711: the past December stays open until
  // 10 January, 23:59, not the whole of January; from the 11th the page waits for the next December
  test('in January the past December stays fully open until 10 January, 23:59', async ({ page }) => {
    const it = await openItogi(page, at(2027, 1, 10, 23, 59));
    await expect(it.h1).toHaveText('Итоги 2026');
    expect(await doorStates(page)).toBe('A'.repeat(31));
  });

  for (const [when, d] of [['11 January, 00:01', at(2027, 1, 11, 0, 1)], ['31 January', at(2027, 1, 31, 12, 0)]] as const)
    test(`on ${when} the next year already waits for its December`, async ({ page }) => {
      const it = await openItogi(page, d);
      await expect(it.h1).toHaveText('Итоги 2027');
      expect(await doorStates(page)).toBe('L'.repeat(31));
    });

  test('an open page moves from the past December to the next year at midnight of 11 January', async ({ page }) => {
    const it = await openItogi(page, at(2027, 1, 10, 23, 59));
    await expect(it.h1).toHaveText('Итоги 2026');
    await page.clock.setSystemTime(at(2027, 1, 11, 0, 1));
    await page.reload();
    await expect(it.h1).toHaveText('Итоги 2027');
    expect(await doorStates(page)).toBe('L'.repeat(31));
  });

  // site 1c4509d, in production since 15d8711: the line under the book that says the calendar is open until 10 January
  // shows only 1–10 January. Checked by visibility, never by its words.
  for (const [when, d, shown] of [
    ['10 December', at(2026, 12, 10, 23, 0), false], ['1 January', at(2027, 1, 1, 12, 0), true],
    ['10 January, 23:59', at(2027, 1, 10, 23, 59), true], ['11 January, 00:01', at(2027, 1, 11, 0, 1), false],
  ] as const)
    test(`the «open until 10 January» line is ${shown ? 'shown' : 'hidden'} on ${when}`, async ({ page }) => {
      await openItogi(page, d);
      const jan = page.locator('p#jan.jan[data-i=janP]');
      await expect(jan).toHaveCount(1);
      if (shown) await expect(jan).toBeVisible(); else await expect(jan).toBeHidden();
    });

  test('from February a new year waits for its December', async ({ page }) => {
    const it = await openItogi(page, at(2027, 2, 1));
    await expect(it.h1).toHaveText('Итоги 2027');
    expect(await doorStates(page)).toBe('L'.repeat(31));
  });

  test('a new year keeps last year’s answers separately', async ({ page }) => {
    await page.addInitScript(() => {
      if (!localStorage.getItem('itogi-2026')) localStorage.setItem('itogi-2026', JSON.stringify({ opened: { 1: 1 }, ans: { 1: { 0: 'x' } } }));
    });
    const it = await openItogi(page, at(2027, 12, 3));
    await expect(it.h1).toHaveText('Итоги 2027');
    await expect(it.opened).toHaveText('0');
  });

  test.describe('the first window (1 December, already opened by the author)', () => {
    test('opens, saves an answer and counts it', async ({ page }) => {
      const it = await openItogi(page, at(2026, 12, 1));
      await it.openDoor(1);
      const field = page.locator('#sheet textarea[data-i], #sheet input[type=text][data-i]').first();
      await field.fill('мой ответ');
      await expect(it.saveState).toHaveText('Сохранено');
      await page.keyboard.press('Escape');
      await expect(it.opened).toHaveText('1');
      await expect(it.answered).toHaveText('1');
      expect(await doorStates(page)).toBe('D' + 'L'.repeat(30));
    });

    test('an answered door is named «date: title, записано» (the name itself is never read out here)', async ({ page }) => {
      const it = await openItogi(page, at(2026, 12, 1));
      await it.openDoor(1);
      await page.locator('#sheet textarea[data-i], #sheet input[type=text][data-i]').first().fill('ответ');
      await page.keyboard.press('Escape');
      const name = (await it.door(1).getAttribute('aria-label')) ?? '';
      // booleans only, so a failure never prints the window title
      expect(name.endsWith(', записано'), 'ends with ", записано"').toBe(true);
      expect(name.includes('есть ответ'), 'no old ", есть ответ"').toBe(false);
      expect(/^\S+, 1 декабря: /.test(name), 'starts with the weekday and date').toBe(true);
    });

    test('the hub lights one window and counts what still waits for an answer after window 1 is opened here', async ({ page }) => {
      test.skip(new URL(ITOGI_URL).origin !== new URL(BASE_URL).origin, 'only when «Итоги» shares okoshki.space with the hub');
      const it = await openItogi(page, at(2026, 12, 1));
      await it.openDoor(1);
      await page.keyboard.press('Escape');
      await page.goto(`${BASE_URL}/?lang=ru`);
      // since 75e1982 a heading and a list; on 1 December one day has come, so one window waits for an answer
      await expect(page.locator('#mItogi .mh')).toHaveText('Твои итоги 2026:');
      await expect(page.locator('#mItogi ul.ml > li')).toHaveText(['открыто 1 окно из 31', 'ждёт ответа: 1']);
      await expect(page.locator('#pItogi .doors i.on')).toHaveCount(1);
      await page.goto(ITOGI_URL);
      await it.openDoor(1);
      await page.locator('#sheet textarea[data-i], #sheet input[type=text][data-i]').first().fill('ответ');
      await page.keyboard.press('Escape');
      await page.goto(`${BASE_URL}/?lang=ru`);
      await expect(page.locator('#mItogi ul.ml > li')).toHaveText(['открыто 1 окно из 31', 'на все есть ответы']);
      await expect(page.locator('#pItogi .doors i.on')).toHaveCount(1);
    });

    test('the answer stays on the device after a reload', async ({ page }) => {
      const it = await openItogi(page, at(2026, 12, 1));
      await it.openDoor(1);
      await page.locator('#sheet textarea[data-i], #sheet input[type=text][data-i]').first().fill('останется');
      await page.keyboard.press('Escape');
      await it.reload();
      await expect(it.answered).toHaveText('1');
      expect(await storageKeys(page)).toContain('itogi-2026');
    });

    test('closes with Escape and the backdrop, returning focus to the door', async ({ page }) => {
      const it = await openItogi(page, at(2026, 12, 1));
      await it.openDoor(1);
      await page.keyboard.press('Escape');
      await expect(it.veil).not.toHaveClass(/\bon\b/);
      await expect(it.door(1)).toBeFocused();
      await it.door(1).click();
      await expect(it.veil).toHaveClass(/\bon\b/);
      await it.veil.click({ position: { x: 4, y: 4 } });
      await expect(it.veil).not.toHaveClass(/\bon\b/);
    });
  });

  test('the she/he switch is Она / Он, like in the other calendars, named for screen readers', async ({ page }) => {
    const it = await openItogi(page, at(2026, 11, 20));
    await expect(page.getByRole('group', { name: 'Обращаться ко мне' })).toBeVisible();
    await expect(it.gender('f')).toHaveText('Она');
    await expect(it.gender('m')).toHaveText('Он');
  });

  test('the she/he switch is remembered', async ({ page }) => {
    const it = await openItogi(page, at(2026, 12, 7));
    await expect(it.gender('f')).toHaveAttribute('aria-pressed', 'true');
    await it.gender('m').click();
    await expect(it.gender('m')).toHaveAttribute('aria-pressed', 'true');
    await it.reload();
    await expect(it.gender('m')).toHaveAttribute('aria-pressed', 'true');
  });

  test('the book is empty until something is answered', async ({ page }) => {
    const it = await openItogi(page, at(2026, 12, 7));
    await expect(it.bookOpen).toBeDisabled();
  });

  test.describe('backup', () => {
    test('saves a JSON copy for this year', async ({ page }) => {
      const it = await openItogi(page, at(2026, 12, 1));
      await it.openDoor(1);
      await page.locator('#sheet textarea[data-i], #sheet input[type=text][data-i]').first().fill('в копию');
      await page.keyboard.press('Escape');
      const { name, text } = await captureDownload(page, () => it.backup.click());
      expect(name).toBe('itogi-2026-kopiya.json');
      const b = JSON.parse(text);
      expect(b.app).toBe('itogi');
      expect(b.year).toBe(2026);
      expect(b.opened['1']).toBe(1);
    });

    test('restores a copy in a clean browser', async ({ page }) => {
      const it = await openItogi(page, at(2026, 12, 3));
      const copy = { app: 'itogi', year: 2026, opened: { 1: 1, 2: 1 }, ans: { 1: { 0: 'a' }, 2: { 0: 'b' } }, t: { 1: 1, 2: 1 } };
      await it.importInput.setInputFiles({ name: 'k.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(copy)) });
      await expect(it.backupMsg).toHaveText('Копия загружена.');
      await expect(it.answered).toHaveText('2');
    });

    test('restoring merges: a window answered here stays answered', async ({ page }) => {
      const it = await openItogi(page, at(2026, 12, 3));
      await it.openDoor(1);
      await page.locator('#sheet textarea[data-i], #sheet input[type=text][data-i]').first().fill('здесь');
      await page.keyboard.press('Escape');
      const copy = { app: 'itogi', year: 2026, opened: { 2: 1 }, ans: { 2: { 0: 'b' } }, t: { 2: 1 } };
      await it.importInput.setInputFiles({ name: 'k.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(copy)) });
      await expect(it.backupMsg).toHaveText('Копия загружена.');
      await expect(it.answered).toHaveText('2');
      expect((await doorStates(page)).slice(0, 2)).toBe('DD');
    });

    test('a round trip (save → clear the browser → load) brings the answers back', async ({ page }) => {
      const it = await openItogi(page, at(2026, 12, 3));
      await it.openDoor(1);
      await page.locator('#sheet textarea[data-i], #sheet input[type=text][data-i]').first().fill('в копию');
      await page.keyboard.press('Escape');
      const { text } = await captureDownload(page, () => it.backup.click());
      await page.evaluate(() => localStorage.clear());
      await it.reload();
      await expect(it.answered).toHaveText('0');
      await it.importInput.setInputFiles({ name: 'k.json', mimeType: 'application/json', buffer: Buffer.from(text) });
      await expect(it.answered).toHaveText('1');
      expect((await doorStates(page))[0]).toBe('D');
    });

    test('explains a copy from another year', async ({ page }) => {
      const it = await openItogi(page, at(2026, 12, 3));
      await it.importInput.setInputFiles({ name: 'k.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify({ app: 'itogi', year: 2025 })) });
      await expect(it.backupMsg).toHaveText('Это копия за 2025 год, а календарь сейчас за 2026.');
    });

    test('rejects files that are not its copies', async ({ page }) => {
      const it = await openItogi(page, at(2026, 12, 3));
      await it.importInput.setInputFiles({ name: 'k.json', mimeType: 'application/json', buffer: Buffer.from('{"app":"god-s-soboy"}') });
      await expect(it.backupMsg).toHaveText('Не получилось прочитать файл. Нужна копия, сохранённая этой страницей.');
    });
  });

  test('stores nothing until something is opened', async ({ page }) => {
    await openItogi(page, at(2026, 12, 7));
    expect(await storageKeys(page)).toEqual([]);
  });

  test('talks only to its own host, Google Fonts and the declared visit counter', async ({ page, network }) => {
    await openItogi(page, at(2026, 12, 7));
    await page.waitForLoadState('networkidle');
    expect(network.foreignHosts([new URL(page.url()).hostname], [...GOOGLE_FONTS, ...DECLARED_ANALYTICS.cloudflare.hosts])).toEqual([]);
  });

  test('answers never leave the device: nothing is sent but the anonymous visit count', async ({ page, network }) => {
    await openItogi(page, at(2026, 12, 7));
    await page.waitForLoadState('networkidle');
    expect(network.outgoingWrites().map((r) => r.url()).filter((u) => !isDeclaredAnalytics(u))).toEqual([]);
  });

  test('no serious WCAG violations (locked view)', async ({ page }, testInfo) => {
    await openItogi(page, at(2026, 11, 20));
    expect(await axeViolations(page, testInfo, { known: 'itogi', attach: false })).toEqual([]);
  });

  test('door names include their visible text (WCAG 2.5.3; fixed 7 Dec 2026)', async ({ page }, testInfo) => {
    await openItogi(page, at(2026, 11, 20));
    expect(await axeViolations(page, testInfo, { only: ['label-content-name-mismatch'], attach: false })).toEqual([]);
  });

  test('nothing overflows and controls are tappable', async ({ page }) => {
    await openItogi(page, at(2026, 11, 20));
    expect(await horizontalOverflow(page)).toEqual([]);
    expect(await smallTapTargets(page, '.wrap')).toEqual([]);
  });

  test('the grid switches to a portrait layout on narrow screens', async ({ page }) => {
    await openItogi(page, at(2026, 11, 20));
    const narrow = (await page.locator('.frame').evaluate((e) => e.clientWidth)) < 600;
    await expect(page.locator('#grid')).toHaveClass(narrow ? /\bpor\b/ : /^(?!.*\bpor\b).*$/);
  });

  test('visual: the locked calendar before December @visual', async ({ page }) => {
    await openItogi(page, at(2026, 11, 20));
    await settle(page);
    await expect(page.locator('.frame')).toHaveScreenshot('itogi-locked-grid.png');
  });
});

test.describe('Итоги года · offline @pwa', () => {
  test('after the first visit the calendar opens without a network, with its answers', async ({ page, context, browserName }) => {
    test.skip(browserName !== 'chromium', 'service worker checks run in Chromium');
    const it = await openItogi(page, at(2026, 12, 8));
    await page.evaluate(() => navigator.serviceWorker.ready);
    await it.reload(); // now controlled by the worker
    await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
    await it.openDoor(1);
    await page.locator('#sheet textarea[data-i], #sheet input[type=text][data-i]').first().fill('ответ офлайн');
    await page.keyboard.press('Escape');
    await context.setOffline(true);
    await it.reload();
    await expect(it.doors).toHaveCount(31);
    await expect(it.answered).toHaveText('1');
    await context.setOffline(false);
  });
});
