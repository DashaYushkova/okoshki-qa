import type { Page } from '@playwright/test';
import { test, expect } from '../../src/fixtures/test';
import { at } from '../../src/utils/dates';
import { doorStates, openItogi, SPOILER_SAFE } from './helpers';

/**
 * «Вставить копию» and in-app browsers (8 Dec 2026, commit 9fcea07). Spoiler-safe: only window 1 is ever
 * answered; state is read from counters and door classes, the backup only for its own fields.
 */
test.use({ ...SPOILER_SAFE, reducedMotion: 'reduce' });
const ANSWER = '#sheet textarea[data-i], #sheet input[type=text][data-i]';
const copyOf = (o: Record<string, unknown> = {}) => JSON.stringify({ app: 'itogi', year: 2026, opened: { 2: 1 }, ans: { 2: { 0: 'b' } }, t: { 2: 1 }, ...o });

async function answerWindow1(page: Page, it: Awaited<ReturnType<typeof openItogi>>) {
  await it.openDoor(1);
  await page.locator(ANSWER).first().fill('здесь');
  await page.keyboard.press('Escape');
  await expect(page.locator('#veil.on')).toHaveCount(0);
}
async function paste(page: Page, text: string) {
  await page.locator('#bPaste').click();
  await page.locator('#pTa').fill(text);
  await page.locator('#pGo').click();
}

test.describe('Итоги · «Вставить копию» @e2e', () => {
  test('the button opens a field with a hint and «Загрузить»', async ({ page }) => {
    await openItogi(page, at(2026, 12, 8));
    const btn = page.locator('#bPaste');
    await expect(btn).toHaveText('Вставить копию');
    await expect(btn).toHaveAttribute('aria-expanded', 'false');
    await expect(page.locator('#pBox')).toBeHidden();
    await btn.click();
    await expect(btn).toHaveAttribute('aria-expanded', 'true');
    await expect(page.locator('#pTa')).toHaveAttribute('placeholder', 'Вставь сюда скопированную копию ответов');
    await expect(page.locator('#pTa')).toHaveAccessibleName(/.+/);
    await expect(page.locator('#pGo')).toHaveText('Загрузить');
  });

  test('in English', async ({ page }) => {
    await openItogi(page, at(2026, 12, 8), { lang: 'en' });
    await expect(page.locator('#bPaste')).toHaveText('Paste a backup');
    await page.locator('#bPaste').click();
    await expect(page.locator('#pTa')).toHaveAttribute('placeholder', 'Paste the copied backup here');
    await expect(page.locator('#pGo')).toHaveText('Load');
  });

  test('a pasted copy loads like a file, then the field empties and closes', async ({ page }) => {
    const it = await openItogi(page, at(2026, 12, 8));
    await paste(page, copyOf());
    await expect(it.backupMsg).toHaveText('Копия загружена.');
    await expect(it.answered).toHaveText('1');
    await expect(page.locator('#pBox')).toBeHidden();
    await page.locator('#bPaste').click();
    await expect(page.locator('#pTa')).toHaveValue('');
  });

  test('text around the copy does not get in the way', async ({ page }) => {
    const it = await openItogi(page, at(2026, 12, 8));
    await paste(page, `Вот моя копия:\n\n${copyOf()}\n\nОтправлено из Instagram`);
    await expect(it.backupMsg).toHaveText('Копия загружена.');
    await expect(it.answered).toHaveText('1');
  });

  test('nothing is wiped: what is here stays, new days are added', async ({ page }) => {
    const it = await openItogi(page, at(2026, 12, 8));
    await answerWindow1(page, it);
    await paste(page, copyOf());
    await expect(it.answered).toHaveText('2');
    expect((await doorStates(page)).slice(0, 2)).toBe('DD');
  });

  test('wrong text is refused and changes nothing', async ({ page }) => {
    const it = await openItogi(page, at(2026, 12, 8));
    await answerWindow1(page, it);
    await paste(page, 'это не копия');
    await expect(it.backupMsg).toHaveText('Не получилось прочитать текст. Нужна копия, сохранённая этой страницей.');
    await expect(it.answered).toHaveText('1');
  });

  test('a copy for another year is explained', async ({ page }) => {
    const it = await openItogi(page, at(2026, 12, 8));
    await paste(page, copyOf({ year: 2025 }));
    await expect(it.backupMsg).toHaveText('Это копия за 2025 год, а календарь сейчас за 2026.');
    await expect(it.answered).toHaveText('0');
  });

  test('a copy made by «Сохранить копию» can be pasted back (round trip)', async ({ page }) => {
    const it = await openItogi(page, at(2026, 12, 8));
    await answerWindow1(page, it);
    const [dl] = await Promise.all([page.waitForEvent('download'), it.backup.click()]);
    const text = await (await import('node:fs/promises')).readFile((await dl.path())!, 'utf8');
    await page.evaluate(() => localStorage.clear());
    await it.reload();
    await expect(it.answered).toHaveText('0');
    await paste(page, text);
    await expect(it.answered).toHaveText('1');
  });
});

const IN_APP = {
  Instagram: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Instagram 360.0.0.0.0',
  Facebook: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 [FBAN/FBIOS;FBAV/490.0.0.0]',
  Threads: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Barcelona 360.0.0.0',
  TikTok: 'Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/130.0 Mobile Safari/537.36 musical_ly_2023901030 BytedanceWebview/d8a21c6',
  LinkedIn: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 [LinkedInApp]/9.30',
} as const;

for (const [app, ua] of Object.entries(IN_APP)) {
  test.describe(`Итоги · inside the ${app} app browser @e2e`, () => {
    test.use({ userAgent: ua });

    test('«Скачать файл .md» is hidden, «Скопировать текст» stays', async ({ page }) => {
      await openItogi(page, at(2026, 12, 8));
      await expect(page.locator('#bDl')).toBeHidden();
      await expect(page.locator('#bCopy')).toBeVisible();
    });
  });
}

test.describe('Итоги · inside an app browser (Instagram) @e2e', () => {
  test.use({ userAgent: IN_APP.Instagram });

  test('«Сохранить копию» copies the backup as text instead of downloading it', async ({ page, clipboard }) => {
    const it = await openItogi(page, at(2026, 12, 8));
    await answerWindow1(page, it);
    let downloaded = false;
    page.on('download', () => { downloaded = true; });
    await it.backup.click();
    await expect(it.backupMsg).toHaveText('Копия скопирована. Открой Итоги в обычном браузере, например в Safari, нажми «Вставить копию» и вставь её туда.');
    const copied = JSON.parse((await clipboard.last())!);
    expect(copied.app).toBe('itogi');
    expect(copied.year).toBe(2026);
    expect(copied.opened['1']).toBe(1);
    expect(downloaded).toBe(false);
  });

  test('if copying fails, the backup is shown as read-only text to copy by hand', async ({ page }) => {
    await page.addInitScript(() => {
      Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: () => Promise.reject(new Error('no')) } });
      document.execCommand = () => false;
    });
    const it = await openItogi(page, at(2026, 12, 8));
    await answerWindow1(page, it);
    await it.backup.click();
    await expect(it.backupMsg).toHaveText('Скопируй весь текст ниже: это и есть копия ответов.');
    const ta = page.locator('#kTa');
    await expect(ta).toBeVisible();
    await expect(ta).toHaveAttribute('readonly', '');
    expect(JSON.parse(await ta.inputValue()).app).toBe('itogi');
  });

  test('the PDF book explains that this app cannot save files', async ({ page }) => {
    await page.addInitScript(() => {
      Object.defineProperty(navigator, 'canShare', { configurable: true, value: () => false });
    });
    const it = await openItogi(page, at(2026, 12, 8));
    await answerWindow1(page, it);
    let downloaded = false;
    page.on('download', () => { downloaded = true; });
    await page.locator('#bPdf').click();
    await expect(page.locator('#bMsg')).toHaveText('Это приложение не умеет сохранять файлы. Открой Итоги в Safari или другом браузере, а ответы перенеси туда через «Сохранить копию».', { timeout: 30_000 });
    expect(downloaded).toBe(false);
  });

  test('a copy made here can be pasted in a normal browser', async ({ page, clipboard, browser }) => {
    const it = await openItogi(page, at(2026, 12, 8));
    await answerWindow1(page, it);
    await it.backup.click();
    const text = (await clipboard.last())!;
    // a normal browser: an ordinary user agent, empty storage
    const ctx = await browser.newContext({ userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36' });
    const p2 = await ctx.newPage();
    const it2 = await openItogi(p2, at(2026, 12, 8));
    await expect(p2.locator('#bDl')).toBeVisible();
    await paste(p2, text);
    await expect(it2.answered).toHaveText('1');
    await ctx.close();
  });
});

test.describe('Итоги · in a normal browser nothing changed @e2e', () => {
  test('«Скачать файл .md» is there and «Сохранить копию» downloads a file', async ({ page }) => {
    const it = await openItogi(page, at(2026, 12, 8));
    await expect(page.locator('#bDl')).toBeVisible();
    const [dl] = await Promise.all([page.waitForEvent('download'), it.backup.click()]);
    expect(dl.suggestedFilename()).toBe('itogi-2026-kopiya.json');
  });
});
