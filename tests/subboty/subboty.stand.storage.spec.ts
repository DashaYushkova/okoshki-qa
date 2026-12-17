import { test, expect } from '../../src/fixtures/test';
import { readStorage } from '../../src/utils/storage';
import { flyAndLand, openStand, openStarted, T, backToFlight, cancelTakeOff } from './helpers';

/** A browser that can’t save, and the calendar open in two tabs at once. */
const NOSAVE_RU = 'Этот браузер не даёт сохранять. Скопируй ответ, чтобы не потерять';
const NOSAVE_EN = 'This browser won’t let the page save. Copy your answer so you don’t lose it';

/** Storage whose writes fail while window.__failSave is true: the warning must come and go. */
async function flakyStorage(page: import('@playwright/test').Page) {
  await page.addInitScript(() => {
    const w = window as unknown as { __failSave: boolean };
    w.__failSave = false;
    const set = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k: string, v: string) {
      if (w.__failSave) throw new DOMException('The quota has been exceeded.', 'QuotaExceededError');
      return set.call(this, k, v);
    };
  });
}
const failSave = (page: import('@playwright/test').Page, on: boolean) => page.evaluate((v) => { (window as unknown as { __failSave: boolean }).__failSave = v; }, on);

/** Check one baggage item in on the Baggage tab. */
async function checkIn(s: Awaited<ReturnType<typeof openStand>>, item: string) {
  await s.tab('Багаж').click();
  const field = s.app.locator('form[data-form] input');
  await field.fill(item);
  await field.press('Enter');
  await expect(s.app.locator('.ltag', { hasText: item })).toHaveCount(1);
}

/** Count the saves this tab hears from other tabs (storage events). */
const listen = (p: import('@playwright/test').Page) =>
  p.evaluate(() => { const w = window as unknown as { __heard: number }; w.__heard = 0; addEventListener('storage', () => { w.__heard++; }); });
/** Wait until this tab has heard the other tab's saves and nothing new has come for a moment, so the next
 *  thing typed here is not caught by a late update (see Б-14). */
async function quiet(p: import('@playwright/test').Page) {
  const heard = () => p.evaluate(() => (window as unknown as { __heard: number }).__heard);
  await expect.poll(heard).toBeGreaterThan(0);
  let last = -1;
  await expect.poll(async () => { const n = await heard(); const same = n === last; last = n; return same; }, { intervals: [400] }).toBe(true);
}

test.describe('Офлайн-субботы · when the browser can’t save @e2e', () => {
  test.use({ reducedMotion: 'reduce' });

  test('storage blocked: a whole flight works for this visit', async ({ page }) => {
    // with nothing readable the stand starts at its own default, 31 December 20:00
    const s = await openStand(page, T.firstSaturday, { storage: 'blocked' });
    await s.pressStand(s.toSaturday); // Saturday 2 January, 10:00: the first flight is open (since Б-65 not on Friday any more)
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
    test(`storage ${how}: an English link (?lang=en) still opens the English calendar (fixed 8 Dec 2026)`, async ({ page }) => {
      const s = await openStand(page, T.firstSaturday, { storage: how, lang: 'en' });
      await expect(s.langButton('en')).toHaveAttribute('aria-pressed', 'true');
      await expect(s.h1).toHaveText('Offline Saturdays');
    });
  }

  test('storage full: the logbook warns that the answers can’t be kept (fixed 8 Dec 2026)', async ({ page }) => {
    const s = await openStarted(page, T.firstSaturday, { storage: 'full' });
    await flyAndLand(s);
    await s.app.locator('#ta').fill('ответ без сохранения');
    await s.button('Дальше').click();
    await expect(page.locator('#nosave')).toHaveAttribute('role', 'alert');
    await expect(page.locator('#nosave')).toHaveText(NOSAVE_RU);
  });

  test('storage blocked: checking baggage in warns too', async ({ page }) => {
    const s = await openStand(page, T.firstSaturday, { storage: 'blocked' });
    await s.pressStand(s.toSaturday); // Saturday 2 January, 10:00 (Б-65)
    await s.start();
    await checkIn(s, 'зонт');
    await expect(page.locator('#nosave')).toHaveText(NOSAVE_RU);
  });

  test('the warning in English', async ({ page }) => {
    const s = await openStarted(page, T.firstSaturday, { storage: 'full', lang: 'en' });
    await s.button('Take-off').click();
    await expect(page.locator('#nosave')).toHaveText(NOSAVE_EN);
  });

  test('no warning while saving works', async ({ page }) => {
    const s = await openStarted(page, T.firstSaturday);
    await flyAndLand(s);
    await s.app.locator('#ta').fill('ответ');
    await s.button('Дальше').click();
    await expect(page.locator('#nosave')).toBeHidden();
  });

  test('the warning goes away after the first save that works', async ({ page }) => {
    await flakyStorage(page);
    const s = await openStarted(page, T.firstSaturday);
    await failSave(page, true);
    await s.button('Взлёт').click();
    await expect(page.locator('#nosave')).toBeVisible();
    await failSave(page, false);
    await cancelTakeOff(s);
    await expect(page.locator('#nosave')).toBeHidden();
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

  test('baggage checked in from two open tabs is all kept (fixed 8 Dec 2026)', async ({ page, context }) => {
    const a = await openStarted(page, T.firstSaturday);
    const b = await openStand(await context.newPage(), T.firstSaturday);
    await listen(b.page);
    await checkIn(a, 'зонт');
    await quiet(b.page);
    await checkIn(b, 'книга');
    const st = await readStorage<{ list?: { text: string }[] }>(page, 'subboty-2027', { stand: true });
    expect((st?.list ?? []).map((x) => x.text).sort()).toEqual(['зонт', 'книга']);
  });

  test('a logbook answer is not wiped by baggage checked in from another tab (fixed 8 Dec 2026)', async ({ page, context }) => {
    const a = await openStarted(page, T.firstSaturday);
    const b = await openStand(await context.newPage(), T.firstSaturday);
    await listen(b.page);
    await flyAndLand(a);
    await a.app.locator('#ta').fill('ответ из первой вкладки');
    await a.button('Дальше').click();
    await quiet(b.page);
    await checkIn(b, 'книга');
    const st = await readStorage<{ e?: Record<string, { t2?: number; a?: Record<string, string> }>; list?: { text: string }[] }>(page, 'subboty-2027', { stand: true });
    expect(Object.values(st?.e?.['0']?.a ?? {})).toContain('ответ из первой вкладки');
    expect(st?.e?.['0']?.t2).not.toBeUndefined(); // still landed
    expect((st?.list ?? []).map((x) => x.text)).toEqual(['книга']);
  });

  test('baggage checked in one tab appears in the other one right away', async ({ page, context }) => {
    const a = await openStarted(page, T.firstSaturday);
    const b = await openStand(await context.newPage(), T.firstSaturday);
    await b.tab('Багаж').click();
    await checkIn(a, 'зонт');
    await expect(b.app.locator('.ltag', { hasText: 'зонт' })).toHaveCount(1);
  });

  test('a take-off in one tab shows in the other one right away', async ({ page, context }) => {
    const a = await openStarted(page, T.firstSaturday);
    const b = await openStand(await context.newPage(), T.firstSaturday);
    await a.button('Взлёт').click();
    await expect(b.passTime('Взлёт: 10:00')).toBeVisible();
  });

  test('typing in the logbook is not interrupted when the other tab saves', async ({ page, context }) => {
    const a = await openStarted(page, T.firstSaturday);
    const b = await openStand(await context.newPage(), T.firstSaturday);
    await listen(b.page);
    await flyAndLand(a);
    const ta = a.app.locator('#ta');
    await ta.click();
    await page.keyboard.type('пишу ');
    await quiet(b.page);
    await checkIn(b, 'книга');
    await page.waitForTimeout(500);
    await expect(ta).toBeFocused();
    await page.keyboard.type('дальше');
    await expect(ta).toHaveValue('пишу дальше');
  });

  test('a half-typed baggage item is kept when the other tab saves (fixed 8 Dec 2026, Б-14)', async ({ page, context }) => {
    const a = await openStarted(page, T.firstSaturday);
    const b = await openStand(await context.newPage(), T.firstSaturday);
    await b.tab('Багаж').click();
    const field = b.app.locator('form[data-form] input');
    await field.click();
    await b.page.keyboard.type('кни');
    await listen(b.page);
    await a.button('Взлёт').click();
    await quiet(b.page);
    await expect(field).toHaveValue('кни');
    await expect(field).toBeFocused();
    expect(await field.evaluate((f) => (f as HTMLInputElement).selectionStart)).toBe(3); // the cursor stays where it was
    await b.page.keyboard.type('га');
    await b.page.keyboard.press('Enter');
    await expect(b.app.locator('.ltag', { hasText: 'книга' })).toHaveCount(1);
  });

  test('each tab keeps its own open tab: the Board in one does not switch the other', async ({ page, context }) => {
    const a = await openStarted(page, T.firstSaturday);
    const b = await openStand(await context.newPage(), T.firstSaturday);
    await b.tab('Табло').click();
    await b.tab('Багаж').click();
    await checkIn(b, 'книга');
    await expect(a.tab('Рейс')).toHaveAttribute('aria-selected', 'true');
  });
});
