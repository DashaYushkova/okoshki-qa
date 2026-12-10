import { expectKnownBug, test, expect } from '../../src/fixtures/test';
import { ROUTES } from '../../src/data/routes';
import { horizontalOverflow } from '../../src/utils/layout';
import { lostData, releasedStand, serveReleased, standStorage, unfitText, USER_TEXTS } from '../../src/utils/upgrade';
import { openStarted, T } from './helpers';

/**
 * Release gate (Dasha, 10 Dec 2026): what a visitor entered with the version in production must survive the release of
 * the stand, be shown in full and fit. A whole first flight (baggage, the logbook with every question, the envelope,
 * a reason and the rating) is filled in with the released stand page (src/utils/upgrade.ts says which), then the same
 * browser opens the stand as it is now.
 *
 * Б-45 (found here, 10 Dec 2026, stand and production): a word longer than the line (no spaces, no hyphens) runs out of
 * its logbook answer and of its baggage tag. It is checked once, at the end; every other text has to fit as usual.
 */
/**
 * While Б-45 is open, a long word widens the whole page on a phone, so every later overflow check would fail on it.
 * Once Б-45 has been measured, these styles stand in for its fix, and the general checks look for anything else.
 * Delete them, and the `addStyleTag` calls, once Б-45 is fixed.
 */
const B45_STANDIN = { log: '#app .ans, #app .ans * { overflow-wrap: anywhere }', baggage: '#app .ltag, #app .ltag * { overflow-wrap: anywhere; min-width: 0 }' };

test.describe('Офлайн-субботы · data entered in the released version survives the update @e2e @upgrade', () => {
  test.use({ serviceWorkers: 'block', reducedMotion: 'reduce' });

  test('baggage, the logbook answers, the bonus letter and the rating are kept, shown and fit', async ({ page }, info) => {
    const { release, stand } = await releasedStand('subboty');
    info.annotations.push({ type: 'released', description: `site ${release.slice(0, 7)}, stand ${stand.slice(0, 7)}` });
    const back = await serveReleased(page, 'subboty', ROUTES.standSubboty);
    const s = await openStarted(page, T.firstSaturday);

    // entered with the released code
    await s.button('Взлёт').click();
    const bag: Record<'short' | 'symbols' | 'word' | 'link', string> = { short: USER_TEXTS.short, symbols: USER_TEXTS.symbols, word: USER_TEXTS.word, link: USER_TEXTS.link };
    const box = s.app.getByRole('textbox', { name: 'Сдать в багаж' });
    for (const [label, t] of Object.entries(bag) as [keyof typeof bag, string][]) {
      await box.fill(t);
      bag[label] = await box.inputValue(); // the field has a length limit: what it took is what was saved
      await s.button('Сдать').click();
    }
    const bagCount = await s.passValue('Багаж').textContent();
    await s.addHours(3);
    await s.button('Посадка').click();
    await s.button(/Поднять шторку/).click();
    const labels = Object.keys(USER_TEXTS) as (keyof typeof USER_TEXTS)[];
    const answers: Record<string, string> = {};
    for (let q = 0; q < 8; q++) {
      const label = labels[q % labels.length], ta = s.app.locator('#ta');
      await ta.fill(`${q + 1}. ${USER_TEXTS[label]}`);
      answers[`answer ${q + 1} (${label})`] = await ta.inputValue();
      if (q === 6) await s.app.locator('.chips .chip').nth(1).click(); // the pull question: a reason as well
      await s.button('Дальше').click();
    }
    await s.button('Достать конверт').last().click();
    const bonus = USER_TEXTS.long;
    await s.app.locator('#ta').fill(bonus);
    await s.button('Дальше').click();
    await s.app.locator('.rate button', { hasText: '4' }).click();
    await s.button('Записать в журнал').click();
    await expect(s.app.getByRole('heading', { name: 'Рейс завершён' })).toBeVisible();
    const before = await standStorage(page);

    // the stand as it is now
    await back();
    await s.reload();
    expect(lostData(before, await standStorage(page), { ...bag, ...answers, bonus }), 'nothing entered is lost').toEqual([]);
    await expect(s.app.getByRole('heading', { name: 'Рейс завершён' })).toBeVisible();
    for (const [label, text] of Object.entries(answers)) await expect(s.app.locator('.ans'), label).toContainText(text.replace(/\s+/g, ' ').trim().slice(0, 40));
    await expect(s.app.locator('.letter.jbonus p')).toContainText(USER_TEXTS.long.slice(0, 40));
    await expect(s.passValue('Багаж')).toHaveText(bagCount!);
    const unbroken = Object.keys(answers).filter((l) => l.endsWith('(word)'));
    const fitting = Object.fromEntries(Object.entries(answers).filter(([l]) => !unbroken.includes(l)));
    expect(await unfitText(page, '#app', { ...fitting, bonus }), 'the logbook fits').toEqual([]);
    const b45 = await unfitText(page, '#app', Object.fromEntries(unbroken.map((l) => [l, answers[l]])));
    await page.addStyleTag({ content: B45_STANDIN.log });
    expect(await horizontalOverflow(page), 'nothing sticks out on the logbook').toEqual([]);

    await s.tab(/Багаж/).click();
    for (const [label, text] of Object.entries(bag)) await expect(s.app.locator('.ltag'), label).toContainText([text]);
    const { word, ...rest } = bag;
    expect(await unfitText(page, '#app', rest), 'the baggage fits').toEqual([]);
    b45.push(...(await unfitText(page, '#app', { 'baggage word': word })));
    await page.addStyleTag({ content: B45_STANDIN.baggage });
    expect(await horizontalOverflow(page), 'nothing sticks out on the baggage tab').toEqual([]);

    await s.tab('Табло').click();
    await expect(s.app.locator('.figs')).toContainText('4,0');
    await expect(s.app.locator('.hb')).toContainText('Было неспокойно');
    expect(await horizontalOverflow(page), 'nothing sticks out on the board').toEqual([]);

    await expectKnownBug('Б-45', () => expect(b45, 'a long word without spaces wraps in the logbook and the baggage').toEqual([]));
  });
});

/**
 * The same step after an update (Dasha, 10 Dec 2026, 20:00): a visitor who stopped half-way finds the page where they
 * left it. «The same step» is what the released version itself shows when it is opened again: the buttons on offer,
 * the logbook question, its progress dots, a half-typed answer and the open tab.
 */
test.describe('Офлайн-субботы · after an update the page is at the same step @e2e @upgrade', () => {
  test.use({ serviceWorkers: 'block', reducedMotion: 'reduce' });
  type S = Awaited<ReturnType<typeof openStarted>>;
  const stepOf = async (s: S) => {
    await expect(s.app).not.toBeEmpty();
    await s.page.waitForTimeout(400); // let a raised shade or a new question settle
    return s.app.evaluate((app) => {
      const shown = (e: Element) => !!(e as HTMLElement).offsetParent || getComputedStyle(e).position === 'fixed';
      const pass = [...app.querySelectorAll('*')].find((e) => e.childElementCount === 0 && e.textContent!.trim() === 'Багаж' && shown(e));
      return {
        buttons: [...app.querySelectorAll('button')].filter(shown).map((b) => b.textContent!.replace(/\s+/g, ' ').trim()).filter((t) => /^(Взлёт|Посадка|Поднять шторку|Дальше|Назад|Достать конверт|Записать в журнал)/.test(t)),
        label: app.querySelector('.lbl')?.textContent ?? null,
        dots: app.querySelectorAll('.dots i.on').length,
        answer: (app.querySelector('#ta') as HTMLTextAreaElement | null)?.value ?? null,
        tab: [...app.querySelectorAll('[role=tab][aria-selected=true]')].map((t) => t.textContent),
        bag: pass?.parentElement?.textContent?.replace(/\s+/g, ' ').trim() ?? null,
      };
    });
  };
  const annotate = async (info: import('@playwright/test').TestInfo) => {
    const { release, stand } = await releasedStand('subboty');
    info.annotations.push({ type: 'released', description: `site ${release.slice(0, 7)}, stand ${stand.slice(0, 7)}` });
  };

  test('in flight: taken off with baggage, not landed yet', async ({ page }, info) => {
    await annotate(info);
    const back = await serveReleased(page, 'subboty', ROUTES.standSubboty);
    const s = await openStarted(page, T.firstSaturday);
    await s.button('Взлёт').click();
    const box = s.app.getByRole('textbox', { name: 'Сдать в багаж' });
    await box.fill(USER_TEXTS.short);
    await s.button('Сдать').click();
    await s.addHours(1);
    await s.reload();
    const was = await stepOf(s);
    expect(was.buttons.some((b) => b.startsWith('Посадка')), 'the released version shows the flight in the air').toBe(true);
    const before = await standStorage(page);

    await back();
    await s.reload();
    expect(lostData(before, await standStorage(page), { bag: USER_TEXTS.short }), 'nothing entered is lost').toEqual([]);
    expect(await stepOf(s), 'the same step').toEqual(was);
    await s.button('Посадка').click();
    await expect(s.button(/Поднять шторку/), 'and the flight lands as it would have').toBeVisible();
  });

  test('the logbook half filled in: three answers given, the fourth half typed', async ({ page }, info) => {
    await annotate(info);
    const back = await serveReleased(page, 'subboty', ROUTES.standSubboty);
    const s = await openStarted(page, T.firstSaturday);
    await s.button('Взлёт').click();
    await s.addHours(3);
    await s.button('Посадка').click();
    await s.button(/Поднять шторку/).click();
    const given: Record<string, string> = {};
    for (const [i, label] of (['short', 'lines', 'symbols'] as const).entries()) {
      await s.app.locator('#ta').fill(USER_TEXTS[label]);
      given[`answer ${i + 1}`] = await s.app.locator('#ta').inputValue();
      await s.button('Дальше').click();
    }
    await s.app.locator('#ta').fill(USER_TEXTS.long);
    // opened again, the page first shows the shade down; raising it goes back into the logbook (at its first question,
    // with every answer kept: Б-49 in subboty.stand.logbook.spec.ts)
    const reopen = async () => {
      await s.reload();
      const first = await stepOf(s);
      if (first.buttons.some((b) => b.startsWith('Поднять шторку'))) await s.button(/Поднять шторку/).click();
      return { first, then: await stepOf(s) };
    };
    const was = await reopen();
    expect(was.then.answer, 'the released version is back in the logbook').not.toBeNull();
    const before = await standStorage(page);

    await back();
    const now = await reopen();
    expect(lostData(before, await standStorage(page), given), 'nothing entered is lost').toEqual([]);
    expect(now, 'the same step, with the same half-typed answer if the released version kept it').toEqual(was);
    expect(await unfitText(page, '#app', given), 'everything fits').toEqual([]);
    expect(await horizontalOverflow(page), 'nothing sticks out').toEqual([]);
    await expect(s.button('Дальше'), 'and the logbook goes on').toBeVisible();
  });
});
