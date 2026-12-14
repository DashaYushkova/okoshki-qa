import { test, expect } from '../../src/fixtures/test';
import { ROUTES } from '../../src/data/routes';
import { horizontalOverflow } from '../../src/utils/layout';
import { lostData, releasedStand, serveReleased, standStorage, unfitText, USER_TEXTS } from '../../src/utils/upgrade';
import { day, habit, noonOf, openAt, startHabit, type PrivychkaPage } from './helpers';

/**
 * Release gate (Dasha, 10 Dec 2026, 10:12 and 20:00): what a visitor entered must survive an update, be shown in full,
 * fit, and the page must open at the same step where the visitor stopped. «Одна привычка» has no release yet, so the
 * data is entered with its stand before the last change to it (src/utils/upgrade.ts), then the same browser opens the
 * stand as it is now. Windows 1–3 hold Dasha's draft texts: nothing here reads them.
 */
test.describe('Одна привычка · what was entered before the last change survives it @e2e @upgrade', () => {
  test.use({ serviceWorkers: 'block', reducedMotion: 'reduce' });
  const later = (page: import('@playwright/test').Page) => page.locator('section[aria-labelledby=lH] li span');
  const addLater = async (page: import('@playwright/test').Page, t: string) => {
    const f = page.locator('form[data-form=later] input');
    await f.fill(t);
    const kept = await f.inputValue(); // the field has a length limit: what it took is what was saved
    await f.press('Enter');
    return kept;
  };
  const annotate = async (info: import('@playwright/test').TestInfo) => {
    const r = await releasedStand('odna-privychka');
    info.annotations.push({ type: 'released', description: `${r.mode === 'previous' ? 'earlier stand' : 'released stand'} ${r.stand.slice(0, 7)}` });
  };
  const reopen = async (p: PrivychkaPage, back: () => Promise<void>) => {
    await back();
    await p.page.reload({ waitUntil: 'load' });
    await expect(p.app).not.toBeEmpty();
  };

  test('a start screen filled in but not started: the fields, the design, each design’s colour and «На потом» are kept', async ({ page }, info) => {
    await annotate(info);
    const back = await serveReleased(page, 'odna-privychka', ROUTES.standPrivychka);
    const p = await openAt(page, noonOf(day(1, 5)));
    await p.name.fill(`${USER_TEXTS.short} ${USER_TEXTS.word}`);
    await p.mini.fill(USER_TEXTS.symbols);
    await p.design('pet').click();
    await p.color('violet').click();
    await p.design('crystal').click();
    await p.color('silver').click();
    const typed = { habit: await p.name.inputValue(), tiny: await p.mini.inputValue() };
    const kept = { 'later 1': await addLater(page, USER_TEXTS.link), 'later 2': await addLater(page, USER_TEXTS.symbols) };
    const before = await standStorage(page);

    await reopen(p, back);
    expect(lostData(before, await standStorage(page), { ...typed, ...kept }), 'nothing entered is lost').toEqual([]);
    await expect(p.kicker, 'still on the start screen').toHaveCount(0);
    await expect(p.name).toHaveValue(typed.habit);
    await expect(p.mini).toHaveValue(typed.tiny);
    await expect(p.design('crystal')).toHaveAttribute('aria-pressed', 'true');
    await expect(p.color('silver')).toHaveAttribute('aria-pressed', 'true');
    await expect(later(page)).toHaveText(Object.values(kept));
    expect(await unfitText(page, '#app', { ...typed, ...kept }), 'everything fits').toEqual([]);
    expect(await horizontalOverflow(page), 'nothing sticks out').toEqual([]);
    await p.design('pet').click();
    await expect(p.color('violet'), 'the tamagotchi kept its own colour').toHaveAttribute('aria-pressed', 'true');
    await p.start.click();
    await expect(p.kicker, 'and it starts as it would have').toHaveText('Утро · шаг 1 из 25');
  });

  test('a habit under way: window 10 opened but not checked in, its answer typed, the marks so far and «На потом» are kept', async ({ page }, info) => {
    // WebKit in CI: the released page is served from GitHub, then the stand opened again — past 45 s at times
    // (ipad-mini, iphone-se-3, iphone-17-pro-max; runs 49155316376 and 49195702594, 13–14 Dec 2026)
    test.slow(info.project.use.browserName === 'webkit' || /safari|iphone|ipad/.test(info.project.name), 'WebKit: the released page and the stand in one test');
    await annotate(info);
    const back = await serveReleased(page, 'odna-privychka', ROUTES.standPrivychka);
    const p = await openAt(page, noonOf(day(1, 1)));
    // the crystal: the camellia was redrawn in 929c585 and its captions changed on purpose («Бронзовые — новые листья» went)
    await startHabit(p, { name: USER_TEXTS.short, mini: '2 страницы', design: 'crystal', color: 'violet' });
    // «Не вышло» changed its meaning in 929c585 (the same step again the next day); the calendar has never been released,
    // so no visitor holds older «не вышло» records: the check-ins here are «сделано» and «по минимуму», whose meaning stayed
    const marks = ['d', 'm', 'd', 'd', 'd', 'm', 'd', 'm', 'd'] as const;
    for (const [i, m] of marks.entries()) {
      await p.mark(m).click();
      await p.goTo(noonOf(day(1, i + 2)));
    }
    await expect(p.kicker, 'the earlier stand said «окно», the stand since 929c585 says «шаг»').toHaveText(/^Утро\s·\s(окно|шаг)\s10\sиз\s25$/);
    const answer = `${USER_TEXTS.long}\n\n${USER_TEXTS.word}\n${USER_TEXTS.symbols}`;
    await page.locator('#ans').fill(answer);
    const typed = { answer: await page.locator('#ans').inputValue(), 'later 1': await addLater(page, USER_TEXTS.short) };
    const was = {
      cells: await p.cells.evaluateAll((c) => c.map((x) => x.className)),
      note: await p.stage.locator('.note').textContent(),
      habit: await page.locator('.hb').first().textContent(),
      pressed: await page.locator('.marks button[aria-pressed=true]').count(),
    };
    const before = await standStorage(page);

    await reopen(p, back);
    expect(lostData(before, await standStorage(page), typed), 'nothing entered is lost').toEqual([]);
    await expect(p.kicker, 'the same window, still open').toHaveText('Утро · шаг 10 из 25');
    expect(await page.locator('.marks button[aria-pressed=true]').count(), 'still not checked in').toBe(was.pressed);
    await expect(page.locator('#ans')).toHaveValue(typed.answer);
    expect(await p.cells.evaluateAll((c) => c.map((x) => x.className)), 'the same marks in the strip').toEqual(was.cells);
    await expect(p.stage.locator('.note'), 'the picture says the same').toHaveText(was.note!);
    await expect(page.locator('.hb').first(), 'the habit and its tiny version').toHaveText(was.habit!);
    await expect(later(page)).toHaveText([typed['later 1']]);
    expect(await unfitText(page, '#app', typed), 'the answer and the list fit').toEqual([]);
    expect(await horizontalOverflow(page), 'nothing sticks out').toEqual([]);
    await p.mark('m').click();
    await expect(p.after, 'and it can be checked in as before').toBeVisible();
  });

  test('«Что дальше?» answered with a habit from «На потом», «Начать» not pressed yet: the start screen with the way back', async ({ page }, info) => {
    await annotate(info);
    const back = await serveReleased(page, 'odna-privychka', ROUTES.standPrivychka);
    // 24 «сделано» and the last one open: the earlier stand's «К 25-му окну» mixed in «не вышло» days, which since
    // 929c585 repeat a step instead of moving on (the calendar was never released: no visitor holds such records)
    const p = await openAt(page, noonOf(day(1, 25)), { state: { h: habit(Array(24).fill('d'), { start: day(1, 1), name: 'читать', design: 'pet', color: 'peach' }) } });
    await addLater(page, 'бегать по утрам');
    await addLater(page, 'учить испанский');
    await expect(p.kicker).toHaveText(/^Утро\s·\s(окно|шаг)\s25\sиз\s25$/);
    await p.mark('d').click();
    await page.locator('button[data-next]', { hasText: 'учить испанский' }).click();
    await expect(p.name).toHaveValue('учить испанский');
    await p.mini.fill('5 слов');
    const backChip = page.locator('button.chip[data-act=back]');
    await expect(backChip).toBeVisible();
    const before = await standStorage(page);

    await reopen(p, back);
    expect(lostData(before, await standStorage(page), { tiny: '5 слов' }), 'nothing entered is lost').toEqual([]);
    await expect(p.name).toHaveValue('учить испанский');
    await expect(p.mini).toHaveValue('5 слов');
    await expect(backChip, 'the way back is still there').toBeVisible();
    await expect(later(page)).toHaveText(['бегать по утрам']);
    await backChip.click();
    await expect(page.locator('#nxH'), 'and it leads to the same final screen').toHaveText('Что дальше?');
    await expect(page.locator('button[data-next]')).toHaveText(['учить испанский', 'бегать по утрам']);
    expect(await horizontalOverflow(page), 'nothing sticks out').toEqual([]);
  });
});
