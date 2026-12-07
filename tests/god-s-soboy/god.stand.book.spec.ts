import { test, expect } from '../../src/fixtures/test';
import { captureDownload } from '../../src/utils/files';
import { answerDoor, jan, openStand } from './helpers';

/** «Книга года»: every answer collected into a book, plus copy and Markdown export. */
test.describe('Год с собой · book of the year @e2e', () => {
  test.use({ reducedMotion: 'reduce' });

  test('the book is disabled and explains itself while empty', async ({ page }) => {
    const god = await openStand(page, 3);
    await expect(god.bookOpen).toBeDisabled();
    await expect(god.bookOpen).toHaveText('Книга пока пустая');
    await expect(god.bookNote).toHaveText('Ответы появятся здесь, когда откроешь первое окно наверху.');
  });

  test('opening a window without answering keeps the book empty', async ({ page }) => {
    const god = await openStand(page, 3);
    await god.openDoor(jan(3));
    await god.closeSheet();
    await expect(god.bookOpen).toBeDisabled();
  });

  for (const [n, word] of [[1, 'ответ'], [2, 'ответа'], [5, 'ответов']] as const) {
    test(`the button counts ${n} ${word}`, async ({ page }) => {
      const god = await openStand(page, 5);
      for (let d = 1; d <= n; d++) await answerDoor(god, jan(d), `запись ${d}`);
      await expect(god.bookOpen).toBeEnabled();
      await expect(god.bookOpen).toHaveText(`Открыть книгу · ${n} ${word}`);
      await expect(god.bookNote).toBeEmpty();
    });
  }

  test('the book opens as a dialog with one entry per answered day', async ({ page }) => {
    const god = await openStand(page, 4);
    await answerDoor(god, jan(2), 'вторая запись');
    await answerDoor(god, jan(4), 'четвёртая запись');
    await god.bookOpen.click();
    await expect(god.bookVeil).toHaveClass(/\bon\b/);
    await expect(page.locator('#bkT')).toBeFocused();
    await expect(god.bookEntries.locator('article.ent')).toHaveCount(2);
    await expect(god.bookEntries.locator('article.ent h4 small')).toHaveText(['Суббота, 2 января', 'Понедельник, 4 января']);
    await expect(god.bookEntries).toContainText('вторая запись');
    await expect(god.bookEntries).toContainText('четвёртая запись');
    await expect(god.bookChips).toHaveCount(1);
    await expect(god.bookChips.first()).toContainText('Янв');
    await expect(god.bookChips.first().locator('small')).toHaveText('2');
  });

  for (const how of ['button', 'Escape', 'backdrop'] as const) {
    test(`the book closes with ${how}`, async ({ page }) => {
      const god = await openStand(page, 2);
      await answerDoor(god, jan(1), 'x');
      await god.bookOpen.click();
      if (how === 'button') await god.bookClose.click();
      if (how === 'Escape') await page.keyboard.press('Escape');
      if (how === 'backdrop') await god.bookVeil.click({ position: { x: 3, y: 3 } });
      await expect(god.bookVeil).not.toHaveClass(/\bon\b/);
      await expect(god.bookOpen).toBeFocused();
    });
  }

  test('a new answer appears in the book without reopening the page', async ({ page }) => {
    const god = await openStand(page, 3);
    await answerDoor(god, jan(1), 'первая');
    await answerDoor(god, jan(3), 'третья');
    await god.bookOpen.click();
    await expect(god.bookEntries.locator('article.ent')).toHaveCount(2);
  });

  test('«Скопировать текст» copies the whole year as Markdown', async ({ page, clipboard }) => {
    const god = await openStand(page, 3);
    await answerDoor(god, jan(3), 'текст для копии');
    await god.copyText.click();
    await expect(god.takeMsg).toHaveText('Скопировано.');
    const md = (await clipboard.last())!;
    expect(md.startsWith('# Год с собой, 2027\n')).toBe(true);
    expect(md).toMatch(/\n## Январь\. .+\n/);
    expect(md).toMatch(/\n### 3 января\. .+\n/);
    expect(md).toContain('текст для копии');
  });

  test('copying falls back to execCommand when the Clipboard API is missing', async ({ page }) => {
    await page.addInitScript(() => {
      Object.defineProperty(navigator, 'clipboard', { configurable: true, value: undefined });
      (window as unknown as { __exec: string[] }).__exec = [];
      document.execCommand = (c: string) => { (window as unknown as { __exec: string[] }).__exec.push(c); return true; };
    });
    const god = await openStand(page, 1);
    await answerDoor(god, jan(1), 'fallback');
    await god.copyText.click();
    await expect(god.takeMsg).toHaveText('Скопировано.');
    expect(await page.evaluate(() => (window as unknown as { __exec: string[] }).__exec)).toEqual(['copy']);
  });

  test('copying reports a failure honestly', async ({ page }) => {
    await page.addInitScript(() => {
      Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: () => Promise.reject(new Error('no')) } });
      document.execCommand = () => false;
    });
    const god = await openStand(page, 1);
    await answerDoor(god, jan(1), 'x');
    await god.copyText.click();
    await expect(god.takeMsg).toHaveText('Не получилось скопировать. Можно выделить текст слева вручную.');
  });

  test('«Скачать файл .md» downloads the year as Markdown', async ({ page }) => {
    const god = await openStand(page, 2);
    await answerDoor(god, jan(2), 'в файл');
    const { name, text } = await captureDownload(page, () => god.downloadMd.click());
    expect(name).toBe('god-s-soboy-2027.md');
    expect(text.startsWith('# Год с собой, 2027\n')).toBe(true);
    expect(text).toContain('в файл');
    await expect(god.takeMsg).toHaveText('Файл скачивается.');
  });

  test('the Markdown export lists days in date order', async ({ page }) => {
    const god = await openStand(page, 6);
    for (const d of [5, 2, 6, 1]) await answerDoor(god, jan(d), `d${d}`);
    const { text } = await captureDownload(page, () => god.downloadMd.click());
    const days = [...text.matchAll(/^### (\d+) января\./gm)].map((m) => Number(m[1]));
    expect(days).toEqual([1, 2, 5, 6]);
  });
});
