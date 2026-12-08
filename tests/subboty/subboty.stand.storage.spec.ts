import { test, expect } from '../../src/fixtures/test';
import { readStorage } from '../../src/utils/storage';
import { flyAndLand, openStand, openStarted, T } from './helpers';

/** A browser that can’t save, and the calendar open in two tabs at once. */
const CANT_SAVE = /не даёт сохранять|не удалось сохранить|не получилось сохранить|не сохраня|не сохранится|can’t save|can't save|won’t let the page save|not saved|couldn’t save|couldn't save/i;

/** Check one baggage item in on the Baggage tab. */
async function checkIn(s: Awaited<ReturnType<typeof openStand>>, item: string) {
  await s.tab('Багаж').click();
  const field = s.app.locator('form[data-form] input');
  await field.fill(item);
  await field.press('Enter');
  await expect(s.app.locator('.ltag', { hasText: item })).toHaveCount(1);
}

test.describe('Офлайн-субботы · when the browser can’t save @e2e', () => {
  test.use({ reducedMotion: 'reduce' });

  test('storage blocked: a whole flight works for this visit', async ({ page }) => {
    // with nothing readable the stand starts at its own default, 31 December 20:00
    const s = await openStand(page, T.firstSaturday, { storage: 'blocked' });
    await s.pressStand(s.plusDay); // Friday 1 January: the first flight is open
    await s.start();
    await flyAndLand(s);
    await s.app.locator('#ta').fill('ответ без сохранения');
    await s.button('Дальше').click();
    await s.button('Назад').click();
    await expect(s.app.locator('#ta')).toHaveValue('ответ без сохранения');
  });

  test('storage full: a whole flight works for this visit', async ({ page }) => {
    const s = await openStarted(page, T.firstSaturday, { storage: 'full' });
    await flyAndLand(s);
    await s.app.locator('#ta').fill('ответ без сохранения');
    await s.button('Дальше').click();
    await s.button('Назад').click();
    await expect(s.app.locator('#ta')).toHaveValue('ответ без сохранения');
  });

  test('storage full: baggage can be checked in for this visit', async ({ page }) => {
    const s = await openStarted(page, T.firstSaturday, { storage: 'full' });
    await checkIn(s, 'зонт');
  });

  for (const how of ['blocked', 'full'] as const) {
    test(`known issue: storage ${how}: an English link (?lang=en) still opens the English calendar`, async ({ page }) => {
      test.fail(true, 'the address is read inside the same try as the storage write, so a failed write drops ?lang=en and the page falls back to Russian');
      const s = await openStand(page, T.firstSaturday, { storage: how, lang: 'en' });
      await expect(s.langButton('en')).toHaveAttribute('aria-pressed', 'true');
      await expect(s.h1).toHaveText('Offline Saturdays');
    });
  }

  test('known issue: storage full: the logbook says the answers can’t be kept', async ({ page }) => {
    test.fail(true, 'the write fails silently: the logbook looks saved and is gone after a reload («Год с собой» warns in this case)');
    const s = await openStarted(page, T.firstSaturday, { storage: 'full' });
    await flyAndLand(s);
    await s.app.locator('#ta').fill('ответ без сохранения');
    await s.button('Дальше').click();
    await expect(page.locator('body')).toContainText(CANT_SAVE, { timeout: 3000 });
  });
});

test.describe('Офлайн-субботы · open in two tabs @e2e', () => {
  test.use({ reducedMotion: 'reduce' });

  test('a tab opened later sees the baggage of the first one', async ({ page, context }) => {
    const a = await openStarted(page, T.firstSaturday);
    await checkIn(a, 'зонт');
    const b = await openStand(await context.newPage(), T.firstSaturday);
    await b.tab('Багаж').click();
    await expect(b.app.locator('.ltag', { hasText: 'зонт' })).toHaveCount(1);
  });

  test('known issue: baggage checked in from two open tabs is all kept', async ({ page, context }) => {
    test.fail(true, 'each tab keeps its own copy and saves it whole: the last tab to save drops the other tab’s items');
    const a = await openStarted(page, T.firstSaturday);
    const b = await openStand(await context.newPage(), T.firstSaturday);
    await checkIn(a, 'зонт');
    await checkIn(b, 'книга');
    const st = await readStorage<{ list?: { text: string }[] }>(page, 'subboty-2027', { stand: true });
    expect((st?.list ?? []).map((x) => x.text).sort()).toEqual(['зонт', 'книга']);
  });

  test('known issue: a logbook answer is not wiped by baggage checked in from another tab', async ({ page, context }) => {
    test.fail(true, 'the other tab saves its older copy of the whole flight, without the answer');
    const a = await openStarted(page, T.firstSaturday);
    const b = await openStand(await context.newPage(), T.firstSaturday);
    await flyAndLand(a);
    await a.app.locator('#ta').fill('ответ из первой вкладки');
    await a.button('Дальше').click();
    await checkIn(b, 'книга');
    await a.reload();
    await a.closeGuide();
    await expect(a.button('Взлёт')).toHaveCount(0); // still landed, not back at the gate
    await a.button('Назад').click();
    await expect(a.app.locator('#ta')).toHaveValue('ответ из первой вкладки');
  });
});
