import { test, expect } from '../../src/fixtures/test';
import { at } from '../../src/utils/dates';
import { captureDownload } from '../../src/utils/files';
import { readStorage, seedStorage } from '../../src/utils/storage';
import { openItogi, SPOILER_SAFE } from './helpers';

/**
 * The book of the year and what can be taken away: the book view, «Скопировать текст», the .md file and the
 * letter about the year (31 December) with its AI prompt. Spoiler-safe: the tests type or seed their own answers
 * and only check that those come back, as yes/no and counts; question text is never read or printed.
 */
test.use({ ...SPOILER_SAFE, reducedMotion: 'reduce' });
type Page = import('@playwright/test').Page;
const ANSWER = '#sheet textarea[data-i], #sheet input[type=text][data-i]';

/** Answers of our own for the given days. Only window 1 is marked opened: the others are never shown. */
async function seedAnswers(page: Page, days: Record<number, string>, extra: { letter?: string; lt?: number } = {}) {
  const ans: Record<number, Record<number, string>> = {}, t: Record<number, number> = {};
  for (const [d, v] of Object.entries(days)) { ans[+d] = { 0: v }; t[+d] = 1; }
  await seedStorage(page, { 'itogi-2026': { opened: { 1: 1 }, ans, t, letter: extra.letter ?? '', lt: extra.lt ?? 0 } });
}
const count = (s: string, part: string) => s.split(part).length - 1;

test.describe('Итоги · the book view @e2e', () => {
  for (const [n, ru, en] of [[1, '1 ответ', '1 answer'], [2, '2 ответа', '2 answers'], [5, '5 ответов', '5 answers'], [21, '21 ответ', '21 answers']] as const) {
    test(`the book button counts ${n} answer(s) in both languages`, async ({ page }) => {
      await seedAnswers(page, Object.fromEntries(Array.from({ length: n }, (_, i) => [i + 1, `ответ ${i + 1}`])));
      const it = await openItogi(page, at(2026, 12, 31));
      await expect(it.bookOpen).toHaveText(`Открыть книгу · ${ru}`);
      await it.langButton('en').click();
      await expect(it.bookOpen).toHaveText(`Open the book · ${en}`);
    });
  }

  test('the book lists the answered windows by day, with our own answers', async ({ page }) => {
    await seedAnswers(page, { 3: 'третий', 1: 'первый', 2: 'второй' });
    const it = await openItogi(page, at(2026, 12, 8));
    await it.bookOpen.click();
    await expect(page.locator('#ents article.ent')).toHaveCount(3);
    await expect(page.locator('#ents article.ent h3 small')).toHaveText([/^\S+, 1 декабря$/, /^\S+, 2 декабря$/, /^\S+, 3 декабря$/]);
    expect(await page.locator('#ents .v').evaluateAll((vs) => vs.map((v) => v.textContent))).toEqual(['первый', 'второй', 'третий']);
  });

  test('it opens on its title and closes with ×, Escape and the backdrop, giving the focus back to its button', async ({ page }) => {
    await seedAnswers(page, { 1: 'первый' });
    const it = await openItogi(page, at(2026, 12, 8));
    for (const close of ['x', 'Escape', 'backdrop'] as const) {
      await it.bookOpen.click();
      await expect(it.bookVeil).toHaveClass(/\bon\b/);
      await expect(page.locator('#bkT')).toBeFocused();
      if (close === 'x') await it.bookClose.click();
      else if (close === 'Escape') await page.keyboard.press('Escape');
      else await it.bookVeil.click({ position: { x: 5, y: 5 } });
      await expect(it.bookVeil).not.toHaveClass(/\bon\b/);
      await expect(it.bookOpen).toBeFocused();
    }
  });
});

test.describe('Итоги · copy the text and the .md file @e2e', () => {
  test('«Скопировать текст» copies the book as Markdown with our answer and says so', async ({ page, clipboard }) => {
    await seedAnswers(page, { 1: 'мой первый ответ', 2: 'мой второй ответ' });
    const it = await openItogi(page, at(2026, 12, 8));
    await page.locator('#bCopy').click();
    await expect(page.locator('#bMsg')).not.toBeEmpty();
    const [md] = await clipboard.texts();
    expect(md.startsWith('# ') && md.includes(' 2026\n')).toBe(true);
    expect(count(md, '\n## ')).toBe(2);
    expect([md.includes('мой первый ответ'), md.includes('мой второй ответ')]).toEqual([true, true]);
    expect(md.indexOf('мой первый ответ') < md.indexOf('мой второй ответ')).toBe(true);
    await expect(it.bookOpen).toBeEnabled();
  });

  test('«Скачать файл .md» saves itogi-2026.md with the same text', async ({ page, clipboard }) => {
    await seedAnswers(page, { 1: 'мой ответ' });
    await openItogi(page, at(2026, 12, 8));
    await page.locator('#bCopy').click();
    const [copied] = await clipboard.texts();
    const { name, text } = await captureDownload(page, () => page.locator('#bDl').click());
    expect(name).toBe('itogi-2026.md');
    expect(text === copied).toBe(true);
    await expect(page.locator('#bMsg')).not.toBeEmpty();
  });

  test('in English the .md has the same name and holds the same answers', async ({ page }) => {
    await seedAnswers(page, { 1: 'my answer' });
    await openItogi(page, at(2026, 12, 8), { lang: 'en' });
    const { name, text } = await captureDownload(page, () => page.locator('#bDl').click());
    expect(name).toBe('itogi-2026.md');
    expect([text.includes('\n## December 1. '), text.includes('my answer')]).toEqual([true, true]);
  });
});

test.describe('Итоги · the letter about the year @e2e', () => {
  test('before 31 December the letter box is hidden', async ({ page }) => {
    const it = await openItogi(page, at(2026, 12, 30));
    await expect(it.letterBox).toBeHidden();
  });

  test('on 31 December the letter is written in place, saved and kept after a reload', async ({ page }) => {
    const it = await openItogi(page, at(2026, 12, 31));
    await expect(it.letterBox).toBeVisible();
    await expect(page.locator('#lTxt')).toBeHidden();
    await page.locator('#lTa').fill('моё письмо о годе');
    const st = await readStorage<{ letter?: string; lt?: number }>(page, 'itogi-2026');
    expect([st?.letter === 'моё письмо о годе', (st?.lt ?? 0) > 0]).toEqual([true, true]);
    await it.reload();
    expect((await page.locator('#lTa').inputValue()) === 'моё письмо о годе').toBe(true);
  });

  test('the AI prompt needs at least three answered windows', async ({ page, clipboard }) => {
    await seedAnswers(page, { 1: 'один', 2: 'два' });
    await openItogi(page, at(2026, 12, 31));
    await page.locator('#bPrompt').click();
    await expect(page.locator('#lMsg')).not.toBeEmpty();
    expect((await clipboard.texts()).length).toBe(0); // a count only: a failure must never print copied text
  });

  test('with three answered windows the prompt is copied with every answer, but not the letter', async ({ page, clipboard }) => {
    await seedAnswers(page, { 1: 'ответ один', 2: 'ответ два', 3: 'ответ три' }, { letter: 'черновик письма', lt: 1 });
    await openItogi(page, at(2026, 12, 31));
    await page.locator('#bPrompt').click();
    await expect(page.locator('#lMsg')).not.toBeEmpty();
    const copied = await clipboard.texts();
    expect(copied.length).toBe(1); // a count only: a failure must never print copied text
    expect(['ответ один', 'ответ два', 'ответ три', 'черновик письма'].map((a) => copied[0].includes(a))).toEqual([true, true, true, false]);
    expect(copied[0].includes('2027')).toBe(true); // the letter looks ahead to the next year
  });

  test('the prompt in English', async ({ page, clipboard }) => {
    await seedAnswers(page, { 1: 'one', 2: 'two', 3: 'three' });
    await openItogi(page, at(2026, 12, 31), { lang: 'en' });
    await page.locator('#bPrompt').click();
    const [p] = await clipboard.texts();
    expect([p.includes('one'), p.includes('three'), p.includes('\n## December 3. ')]).toEqual([true, true, true]);
  });

  test('the .md ends with the letter', async ({ page }) => {
    await seedAnswers(page, { 1: 'ответ' }, { letter: 'письмо в конце', lt: 1 });
    await openItogi(page, at(2026, 12, 31));
    const { text } = await captureDownload(page, () => page.locator('#bDl').click());
    expect(count(text, '\n## ')).toBe(2);
    expect(text.lastIndexOf('\n## ') < text.indexOf('письмо в конце') && text.indexOf('ответ') < text.lastIndexOf('\n## ')).toBe(true);
  });
});
