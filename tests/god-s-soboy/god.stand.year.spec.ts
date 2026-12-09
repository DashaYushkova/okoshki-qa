import { test, expect } from '../../src/fixtures/test';
import { readStorage } from '../../src/utils/storage';
import { answerDoor, day, openStandAt } from './helpers';

/**
 * The rest of the year on the stand (date panel, site e632edd, Б-11): new months opening, February,
 * windows that look back (1 Apr, 1 Jul, 1 Oct, 31 Dec; 30 Dec), letters, the book across months,
 * ‹ › over a month border and the year switch in 2028. Placeholder content only.
 */
test.use({ reducedMotion: 'reduce' });
const nav = (page: import('@playwright/test').Page, dir: '‹' | '›') => page.locator('#sheet button.nav', { hasText: dir });

test.describe('Год с собой · stand date panel @e2e', () => {
  test('the panel shows the stand day and its buttons move it', async ({ page }) => {
    const god = await openStandAt(page, '2027-01-01T12:00');
    const panel = page.getByRole('region', { name: 'Панель тестового стенда' });
    await expect(panel).toBeVisible();
    const now = page.locator('#gNow');
    await expect(now).toHaveText('Пт, 1 января 2027 · 12:00');
    for (const [btn, want] of [
      ['#gDay', 'Сб, 2 января 2027 · 12:00'],
      ['#gMonth', 'Пн, 1 февраля 2027 · 12:00'],
      ['#gDec31', 'Пт, 31 декабря 2027 · 12:00'],
      ['#gYear', 'Сб, 1 января 2028 · 12:00'],
    ] as const) {
      await page.locator(btn).click();
      await expect(now).toHaveText(want);
    }
    await expect(god.h1).toBeVisible();
  });

  test('«Сначала» wipes the stand and goes back to 1 January 2027', async ({ page }) => {
    const god = await openStandAt(page, day(3, 10) + 'T12:00');
    await answerDoor(god, day(3, 1), 'мартовский ответ'); // written by the page, so nothing seeds it back on reload
    await expect(god.answered).toHaveText('1');
    await page.locator('#gReset').click();
    await expect(page.locator('#gNow')).toHaveText('Пт, 1 января 2027 · 12:00');
    await expect(god.answered).toHaveText('0');
    expect(await readStorage(page, 'god-2027', { stand: true }).then((s) => (s as { ans?: object } | null)?.ans ?? {})).toEqual({});
  });

  test('the panel does not cover the bottom of the page', async ({ page }) => {
    await openStandAt(page, '2027-01-01T12:00');
    const padding = await page.evaluate(() => parseFloat(getComputedStyle(document.body).paddingBottom));
    const panelH = (await page.locator('#gStand').boundingBox())!.height;
    expect(padding).toBeGreaterThanOrEqual(panelH);
  });
});

test.describe('Год с собой · new months @e2e', () => {
  test('on 1 February the February tab opens, March stays locked, January stays readable', async ({ page }) => {
    const god = await openStandAt(page, '2027-02-01T12:00');
    await expect(god.monthName).toHaveText('Февраль');
    await expect(god.monthTab(2)).toHaveAttribute('aria-current', 'true');
    await expect(god.monthTab(1)).not.toHaveAttribute('aria-disabled', 'true');
    await expect(god.monthTab(3)).toHaveAttribute('aria-disabled', 'true');
    await expect(god.door(day(2, 1))).toHaveClass(/\btoday\b/);
    await expect(god.door(day(2, 2))).toHaveClass(/\block\b/);
    await god.monthTab(1).click();
    await expect(god.monthName).toHaveText('Январь');
  });

  test('February 2027 has 28 windows and none for the 29th–31st', async ({ page }) => {
    const god = await openStandAt(page, '2027-02-15T12:00');
    await expect(god.doors).toHaveCount(28);
    for (const d of [29, 30, 31]) await expect(god.door(`2027-02-${d}`)).toHaveCount(0);
  });

  test('the theme of a month shows once it has started', async ({ page }) => {
    const god = await openStandAt(page, '2027-03-01T12:00');
    await expect(god.monthTheme).not.toBeEmpty();
    await god.clickLockedMonth(4);
    await expect(god.toast).toContainText('Апрель откроется 1 апреля.');
  });

  test('a new month starts at midnight while the page stays open (fixed 8 Dec 2026, Б-13)', async ({ page }) => {
    await page.clock.install({ time: new Date('2026-12-08T12:00:00+04:00') });
    const god = await openStandAt(page, '2027-03-31T23:58');
    await expect(god.monthName).toHaveText('Март');
    let loads = 0;
    page.on('load', () => loads++);
    await page.clock.runFor(3 * 60_000);
    await expect(page.locator('#gNow')).toHaveText(/^Чт,\s1\sапреля\s2027\s·\s00:0\d$/, { timeout: 10_000 });
    await expect(god.monthTab(4)).not.toHaveAttribute('aria-disabled', 'true');
    await expect(god.door(day(4, 1))).toHaveClass(/\btoday\b/);
    expect(loads).toBe(1); // the calendar's own midnight reload, once
    await page.clock.runFor(5 * 60_000);
    await page.waitForTimeout(500);
    expect(loads).toBe(1); // and no reload loop after it
  });

  test('leaving the page keeps the stand time, with seconds, and it opens from there', async ({ page }) => {
    await page.clock.install({ time: new Date('2026-12-08T12:00:00+04:00') });
    await openStandAt(page, '2027-01-01T12:00');
    await page.clock.runFor(90_000);
    await page.reload({ waitUntil: 'load' });
    expect(await page.evaluate(() => localStorage.getItem('god-stand-day'))).toMatch(/^2027-01-01T12:01:\d\d$/);
    await expect(page.locator('#gNow')).toHaveText('Пт, 1 января 2027 · 12:01');
  });

  test('a day with seconds in the key is accepted', async ({ page }) => {
    await openStandAt(page, '2027-04-01T00:00:10');
    await expect(page.locator('#gNow')).toHaveText('Чт, 1 апреля 2027 · 00:00');
  });

  test('a button of the panel still sets its day exactly', async ({ page }) => {
    await page.clock.install({ time: new Date('2026-12-08T12:00:00+04:00') });
    await openStandAt(page, '2027-01-01T12:00');
    await page.clock.runFor(5 * 60_000);
    await page.locator('#gMonth').click();
    await expect(page.locator('#gNow')).toHaveText('Пн, 1 февраля 2027 · 12:00');
    expect(await page.evaluate(() => localStorage.getItem('god-stand-day'))).toMatch(/^2027-02-01T12:00(:00)?$/);
  });

  test('the progress bars fill month by month', async ({ page }) => {
    const god = await openStandAt(page, '2027-03-15T12:00', { answers: { [day(1, 3)]: 'а', [day(2, 3)]: 'б', [day(3, 3)]: 'в', [day(3, 4)]: 'г' } });
    await expect(god.answered).toHaveText('4');
    await expect(god.bars.nth(2)).toHaveAttribute('aria-label', /^Март: 2 ответа из 31$/);
    await expect(god.bars.nth(1)).toHaveAttribute('aria-label', /^Февраль: 1 ответ из 28$/);
  });
});

test.describe('Год с собой · moving between windows over a month border @e2e', () => {
  test('› from 31 January leads to 1 February and switches the month', async ({ page }) => {
    const god = await openStandAt(page, '2027-02-02T12:00');
    await god.monthTab(1).click();
    await god.openDoor(day(1, 31));
    await god.closeSheet();
    await god.monthTab(2).click();
    await god.openDoor(day(2, 1));
    await god.closeSheet();
    await god.monthTab(1).click();
    await god.openDoor(day(1, 31));
    await expect(nav(page, '›')).toHaveText('1 февраля ›');
    await nav(page, '›').click();
    await expect(page.locator('#sheet .sh-top span').first()).toHaveText(/1\sфевраля$/);
    await god.closeSheet();
    await expect(god.monthName).toHaveText('Февраль');
  });
});

test.describe('Год с собой · windows that look back @e2e', () => {
  test('1 April shows the answer from 1 January', async ({ page }) => {
    const god = await openStandAt(page, '2027-04-01T12:00', { answers: { [day(1, 1)]: 'ответ первого января' } });
    await god.openDoor(day(4, 1));
    const hist = page.locator('#sheet details.hist');
    await expect(hist).toHaveCount(1);
    await expect(hist).toContainText('ответ первого января');
  });

  test('1 April without an answer on 1 January shows no history', async ({ page }) => {
    const god = await openStandAt(page, '2027-04-01T12:00');
    await god.openDoor(day(4, 1));
    await expect(page.locator('#sheet details.hist')).toHaveCount(0);
  });

  test('31 December shows all four earlier answers, unfolded', async ({ page }) => {
    const answers = { [day(1, 1)]: 'январь', [day(4, 1)]: 'апрель', [day(7, 1)]: 'июль', [day(10, 1)]: 'октябрь' };
    const god = await openStandAt(page, '2027-12-31T12:00', { answers });
    await god.openDoor(day(12, 31));
    const hist = page.locator('#sheet details.hist');
    await expect(hist).toHaveAttribute('open', '');
    for (const v of Object.values(answers)) await expect(hist).toContainText(v);
  });

  test('30 December brings back the fourth Sunday of January', async ({ page }) => {
    const god = await openStandAt(page, '2027-12-30T12:00', { answers: { [day(1, 24)]: 'воскресный ответ' } });
    await god.openDoor(day(12, 30));
    await expect(page.locator('#sheet .ref')).toContainText('воскресный ответ');
  });

  test('30 December without that Sunday’s answer shows no reference', async ({ page }) => {
    const god = await openStandAt(page, '2027-12-30T12:00');
    await god.openDoor(day(12, 30));
    await expect(page.locator('#sheet .ref')).toHaveCount(0);
  });
});

test.describe('Год с собой · letters and the book across months @e2e', () => {
  test('on the last day of April the letter offers every month that has ended', async ({ page }) => {
    await openStandAt(page, '2027-04-30T12:00');
    const opts = await page.locator('#lSel option').allTextContents();
    expect(opts).toEqual(['Январь', 'Февраль', 'Март', 'Апрель']);
    await expect(page.locator('#lSel')).toHaveValue('4');
  });

  test('on 31 December the letter about the whole year is offered too', async ({ page }) => {
    await openStandAt(page, '2027-12-31T12:00');
    const opts = await page.locator('#lSel option').allTextContents();
    expect(opts).toHaveLength(13);
    await expect(page.locator('#lSel')).toHaveValue('year');
  });

  test('the year letter asks for at least ten answered windows', async ({ page, clipboard }) => {
    const nine = Object.fromEntries(Array.from({ length: 9 }, (_, i) => [day(1, i + 2), `ответ ${i}`]));
    await openStandAt(page, '2027-12-31T12:00', { answers: nine });
    await page.locator('#bPrompt').click();
    await expect(page.locator('#lMsg')).not.toBeEmpty();
    expect(await clipboard.texts()).toEqual([]);
  });

  test('a month letter and the year letter are kept apart and show in the book', async ({ page }) => {
    const god = await openStandAt(page, '2027-12-31T12:00', { answers: { [day(3, 3)]: 'мартовский' }, letters: { 3: 'письмо за март', year: 'письмо о годе' } });
    await god.bookOpen.click();
    await expect(page.locator('#ents')).toContainText('письмо о годе');
    await page.getByRole('group', { name: 'Месяц' }).getByRole('button', { name: /^Мар/ }).click();
    await expect(page.locator('#ents')).toContainText('письмо за март');
  });

  test('the book has a chip per month with answers, and a chip shows only its month', async ({ page }) => {
    const god = await openStandAt(page, '2027-03-15T12:00', { answers: { [day(1, 2)]: 'январский', [day(3, 2)]: 'мартовский 1', [day(3, 3)]: 'мартовский 2' } });
    await god.bookOpen.click();
    const chips = page.getByRole('group', { name: 'Месяц' }).getByRole('button');
    await expect(chips).toHaveCount(2);
    await expect(chips.nth(0)).toContainText('Янв');
    await expect(chips.nth(0).locator('small')).toHaveText('1');
    await expect(chips.nth(1).locator('small')).toHaveText('2');
    await expect(chips.nth(1)).toHaveAttribute('aria-pressed', 'true'); // the month on screen
    await expect(page.locator('#ents article.ent')).toHaveCount(2);
    await chips.nth(0).click();
    await expect(chips.nth(0)).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('#ents article.ent')).toHaveCount(1);
    await expect(page.locator('#ents')).toContainText('январский');
  });
});

test.describe('Год с собой · the year switch @e2e', () => {
  test('in 2028 a 2027 / 2028 switch appears and opens last year’s answers', async ({ page }) => {
    const god = await openStandAt(page, '2028-01-02T12:00', { year: 2027, answers: { [day(3, 3)]: 'ответ 2027 года' } });
    const yrs = page.locator('#yrs');
    await expect(yrs).toBeVisible();
    await expect(yrs.getByRole('button')).toHaveText(['2027', '2028']);
    await expect(yrs.getByRole('button', { name: '2028' })).toHaveAttribute('aria-pressed', 'true');
    await yrs.getByRole('button', { name: '2027' }).click();
    await expect(yrs.getByRole('button', { name: '2027' })).toHaveAttribute('aria-pressed', 'true');
    await expect(god.monthName).toHaveText('Декабрь');
    await expect(god.answered).toHaveText('1');
  });

  // 2028 is a leap year: the calendar goes on by itself, from zero, with 366 windows (daysInYear on the page)
  test('on 1 January 2028 the new year starts from zero, out of 366, and 2027 stays one switch away', async ({ page }) => {
    const god = await openStandAt(page, '2028-01-01T12:00', { year: 2027, answers: { [day(3, 3)]: 'ответ 2027 года' } });
    await expect(god.total).toHaveText('366');
    await expect(god.opened).toHaveText('0');
    await expect(god.answered).toHaveText('0');
    await expect(god.monthName).toHaveText('Январь');
    await expect(god.door(day(1, 1, 2028))).toHaveCount(1);
    await expect(page.locator('#yrs').getByRole('button', { name: '2028' })).toHaveAttribute('aria-pressed', 'true');
  });

  test('February 2028 has 29 windows, and the 29th opens with its question', async ({ page }) => {
    const god = await openStandAt(page, '2028-02-29T12:00');
    await expect(god.doors).toHaveCount(29);
    await expect(god.door('2028-02-30')).toHaveCount(0);
    await god.openDoor('2028-02-29');
    await expect(page.locator('#veil.on')).toBeVisible();
    await expect(god.sheetTitle).not.toBeEmpty();
    await expect(page.locator('#sheet textarea').first()).toBeVisible();
    await god.closeSheet();
    await expect(god.opened).toHaveText('1');
  });

  test('31 December 2028 is window 366, and the year letter is about «Весь 2028 год»', async ({ page }) => {
    const god = await openStandAt(page, '2028-12-31T12:00');
    await expect(god.doors).toHaveCount(31);
    await god.openDoor('2028-12-31');
    await expect(page.locator('#veil.on')).toBeVisible();
    await expect(god.sheetTitle).not.toBeEmpty();
    await god.closeSheet();
    await expect(god.opened).toHaveText('1');
    await expect(god.total).toHaveText('366');
    await expect(page.locator('#lSel')).toHaveValue('year');
    await expect(page.locator('#lSel option[value="year"]')).toHaveText('Весь 2028 год');
  });

  test('with answers in one year only there is no year switch', async ({ page }) => {
    await openStandAt(page, '2027-06-01T12:00', { answers: { [day(3, 3)]: 'ответ' } });
    await expect(page.locator('#yrs')).toBeHidden();
  });
});
