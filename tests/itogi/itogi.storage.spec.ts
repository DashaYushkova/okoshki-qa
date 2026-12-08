import { test, expect } from '../../src/fixtures/test';
import { at } from '../../src/utils/dates';
import { doorStates, openItogi, SPOILER_SAFE } from './helpers';

/**
 * A browser that can’t save, and the calendar open in two tabs. Spoiler-safe: only window 1,
 * state read from door classes and counters, never from text.
 */
test.use({ ...SPOILER_SAFE, reducedMotion: 'reduce' });
const ANSWER = '#sheet textarea[data-i], #sheet input[type=text][data-i]';

async function answerWindow1(page: import('@playwright/test').Page, it: Awaited<ReturnType<typeof openItogi>>) {
  await it.openDoor(1);
  await page.locator(ANSWER).first().fill('ответ');
  await page.keyboard.press('Escape');
  await expect(page.locator('#veil.on')).toHaveCount(0);
}

test.describe('Итоги · when the browser can’t save @e2e', () => {
  for (const how of ['blocked', 'full'] as const) {
    test(`storage ${how}: window 1 opens and can be answered for this visit`, async ({ page }) => {
      const it = await openItogi(page, at(2026, 12, 8), { storage: how });
      await answerWindow1(page, it);
      expect((await doorStates(page))[0]).toBe('D');
      await expect(it.answered).toHaveText('1');
    });

    test(`storage ${how}: an English link (?lang=en) still opens the English calendar (fixed 8 Dec 2026)`, async ({ page }) => {
      const it = await openItogi(page, at(2026, 12, 8), { storage: how, lang: 'en' });
      await expect(it.langButton('en')).toHaveAttribute('aria-pressed', 'true');
    });
  }
});

test.describe('Итоги · open in two tabs @e2e', () => {
  test('a tab opened later sees window 1 answered', async ({ page, context }) => {
    const a = await openItogi(page, at(2026, 12, 8));
    await answerWindow1(page, a);
    const p2 = await context.newPage();
    await openItogi(p2, at(2026, 12, 8));
    expect((await doorStates(p2))[0]).toBe('D');
  });

  test('an answer is not wiped when the other open tab opens the same window (fixed 8 Dec 2026)', async ({ page, context }) => {
    const a = await openItogi(page, at(2026, 12, 8));
    const p2 = await context.newPage();
    const b = await openItogi(p2, at(2026, 12, 8));
    await answerWindow1(page, a);
    await b.openDoor(1);
    await p2.keyboard.press('Escape');
    await page.reload();
    expect((await doorStates(page))[0]).toBe('D');
  });

  test('an answer written in one tab shows up in the other one right away, without a reload', async ({ page, context }) => {
    const a = await openItogi(page, at(2026, 12, 8));
    const p2 = await context.newPage();
    const b = await openItogi(p2, at(2026, 12, 8));
    await answerWindow1(page, a);
    await expect.poll(async () => (await doorStates(p2))[0]).toBe('D');
    await expect(b.answered).toHaveText('1');
  });
});
