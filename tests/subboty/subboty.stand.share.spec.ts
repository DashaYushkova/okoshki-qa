import { test, expect } from '../../src/fixtures/test';
import type { Locator, Page } from '@playwright/test';
import { horizontalOverflow } from '../../src/utils/layout';
import { copiedSoFar, expectThreeButtons, fakeShareSheet, instagramOnComputer, isCoarse, noShareSheet, pictureOf, pressHidden, SHARE_LABELS, sharedSoFar, storyGrabber, stubInstagram, telegramOnClick } from '../../src/utils/share';
import { flyAndLand, openStand, openStarted, T } from './helpers';

/**
 * «Поделиться» in «Офлайн-субботы» (site 1f6a2fa; Dasha, 10 Dec 2026, 21:01): «Телеграм», «Инстаграм», «Ещё» on the
 * cover (under «Как это работает») and in the board's «Копия ответов и напоминание» card. Telegram gets variant 1,
 * «режим полёта». The story picture is the boarding pass of the current or nearest flight, okoshki-subboty-NN.png.
 */
const LINE = {
  ru: '«Офлайн-субботы» — каждую субботу 2027 года телефон в режиме полёта, а вечером короткий бортовой журнал: как прошёл день без сети.',
  en: 'Offline Saturdays: every Saturday in 2027, your phone goes into airplane mode, and in the evening there’s a short flight log about how the day went offline.',
};
const SITE = { ru: 'https://okoshki.space/subboty/', en: 'https://okoshki.space/subboty/?lang=en' };
const onCover = (page: Page) => page.locator('section.card:has(button[data-act=start]) .shr');
const onBoard = (page: Page) => page.locator('section.card.set .shr');
const igIn = (root: Locator) => root.locator('[data-sh=ig]');

test.describe('Офлайн-субботы · «Поделиться» @e2e', () => {
  test.use({ reducedMotion: 'reduce' });

  for (const lang of ['ru', 'en'] as const)
    test(`${lang.toUpperCase()}: on the cover, under «Как это работает»: three buttons and variant 1 for Telegram`, async ({ page }) => {
      await fakeShareSheet(page);
      await openStand(page, T.newYearsEve, { lang });
      const root = onCover(page);
      await expectThreeButtons(root, lang, { line: LINE[lang], site: SITE[lang] });
      const how = page.locator('section.card:has(button[data-act=start]) [data-act=how]');
      expect((await root.boundingBox())!.y, 'below «Как это работает»').toBeGreaterThan((await how.boundingBox())!.y);
      expect((await telegramOnClick(page, root.locator('[data-sh=tg]'))).url).toBe(`${LINE[lang]}\n\n${SITE[lang]}`);
    });

  for (const lang of ['ru', 'en'] as const)
    test(`${lang.toUpperCase()}: in «Копия ответов и напоминание» on the board`, async ({ page }) => {
      await fakeShareSheet(page);
      const s = await openStarted(page, T.firstSaturday, { lang });
      await s.tab(lang === 'ru' ? 'Табло' : /^Board$/).click();
      await expectThreeButtons(onBoard(page), lang, { line: LINE[lang], site: SITE[lang] });
      expect((await telegramOnClick(page, onBoard(page).locator('[data-sh=tg]'))).url).toBe(`${LINE[lang]}\n\n${SITE[lang]}`);
    });

  test('«Ещё» hands the share sheet the same message', async ({ page }) => {
    await fakeShareSheet(page);
    await openStand(page, T.newYearsEve);
    await onCover(page).locator('[data-sh=more]').click();
    await expect.poll(() => sharedSoFar(page)).toEqual([expect.objectContaining({ text: `${LINE.ru}\n\n${SITE.ru}` })]);
  });

  test('without a share sheet «Ещё» stays «Ещё» and copies the address, no «Ссылка» on the page (ff880bf)', async ({ page, clipboard }) => {
    void clipboard;
    await noShareSheet(page);
    await openStand(page, T.newYearsEve);
    const more = onCover(page).locator('[data-sh=more]');
    await expect(more).toHaveText(SHARE_LABELS.ru.more);
    await more.click();
    await expect(more).toHaveText(SHARE_LABELS.ru.copied);
    expect(await copiedSoFar(page)).toEqual([SITE.ru]);
    await expect(page.getByRole('button', { name: /^(Ссылка|Link)$/ }), 'no «Ссылка» label left (ff880bf)').toHaveCount(0);
  });

  test('«Инстаграм»: the nearest flight’s boarding pass, 1080×1920, by the share sheet on a phone, saved plus instagram.com on a computer', async ({ page }) => {
    await fakeShareSheet(page);
    await openStand(page, T.newYearsEve);
    const ig = igIn(onCover(page));
    if (await isCoarse(page)) {
      await ig.click();
      await expect.poll(() => sharedSoFar(page), { timeout: 15_000 }).toHaveLength(1);
      expect((await sharedSoFar(page))[0].files).toEqual([{ name: 'okoshki-subboty-01.png', type: 'image/png', width: 1080, height: 1920 }]);
    } else {
      const { picture, tab, labels } = await instagramOnComputer(page, ig);
      expect([picture.name, picture.type, picture.width, picture.height]).toEqual(['okoshki-subboty-01.png', 'image/png', 1080, 1920]);
      expect(tab).toMatch(/^https:\/\/www\.instagram\.com\/?$/);
      expect(labels, 'the button said the picture was saved').toContain(SHARE_LABELS.ru.saved);
    }
  });

  /** shIdx: the flight open now, else the next one; flight numbers are 01–52. */
  for (const [when, at, nn] of [
    ['on the first Saturday', T.firstSaturday, '01'],
    ['on Monday after the first flight closed', T.afterFirstClosed, '02'],
    ['on the second Saturday', T.secondSaturday, '02'],
  ] as const)
    test(`the boarding pass is the current or nearest flight’s: ${when} → ${nn}`, async ({ page }) => {
      await noShareSheet(page);
      const s = await openStarted(page, at);
      await s.tab('Табло').click();
      const ig = igIn(onBoard(page));
      const coarse = await isCoarse(page);
      const [d] = await Promise.all([page.waitForEvent('download'), coarse ? ig.click() : instagramOnComputer(page, ig)]);
      expect(d.suggestedFilename()).toBe(`okoshki-subboty-${nn}.png`);
    });

  test('another flight, another boarding pass; the same flight, the same picture', async ({ page }) => {
    await noShareSheet(page);
    const s = await openStarted(page, T.firstSaturday);
    await s.tab('Табло').click();
    const grab = await storyGrabber(page, igIn(onBoard(page)));
    const first = await grab();
    expect((await grab()).equals(first)).toBe(true);
    await s.addHours(T.secondSaturday - T.firstSaturday);
    await s.tab('Табло').click();
    const grab2 = await storyGrabber(page, igIn(onBoard(page)));
    expect((await grab2()).equals(first)).toBe(false);
  });

  for (const w of [320, 360])
    test(`at ${w} px the cover's row fits: labels whole, nothing sticks out`, async ({ page }) => {
      await page.setViewportSize({ width: w, height: 700 });
      await openStand(page, T.newYearsEve);
      for (const b of await onCover(page).locator('[data-sh]').all()) expect(await b.evaluate((e) => e.scrollWidth <= e.clientWidth + 1), 'a label fits').toBe(true);
      expect(await horizontalOverflow(page)).toEqual([]);
    });

  for (const w of [320, 360])
    test(`at ${w} px the board's row fits too`, async ({ page }) => {
      await page.setViewportSize({ width: w, height: 700 });
      const s = await openStarted(page, T.firstSaturday);
      await s.tab('Табло').click();
      for (const b of await onBoard(page).locator('[data-sh]').all()) expect(await b.evaluate((e) => e.scrollWidth <= e.clientWidth + 1), 'a label fits').toBe(true);
      expect(await horizontalOverflow(page)).toEqual([]);
    });

  /**
   * Site 195f5b3, 23249ac, 68532af (Dasha, 11 Dec 2026, 12:11–12:25): once a flight has landed, the story picture is the
   * real pass of the latest landed flight (its times, «ПРИБЫЛ», film and baggage), not the general one; until then the
   * general pass of the current or nearest flight. File okoshki-subboty-NN.png, NN the flight on the pass.
   */
  test('after a landing the story is that flight’s real pass, and it stays the latest landed one', async ({ page }) => {
    await noShareSheet(page);
    await stubInstagram(page);
    const coarse = await isCoarse(page);
    const grab = async () => {
      const ig = igIn(onBoard(page));
      const [d] = await Promise.all([page.waitForEvent('download'), coarse ? ig.click() : pressHidden(ig)]);
      for (const t of page.context().pages()) if (t !== page) await t.close();
      return pictureOf(d);
    };
    const s = await openStarted(page, T.firstSaturday);
    await s.tab('Табло').click();
    const general = await grab();
    expect([general.name, general.width, general.height]).toEqual(['okoshki-subboty-01.png', 1080, 1920]);
    await s.tab('Рейс').click();
    await flyAndLand(s);
    await s.tab('Табло').click();
    const landed = await grab();
    expect([landed.name, landed.width, landed.height]).toEqual(['okoshki-subboty-01.png', 1080, 1920]);
    expect(landed.bytes.equals(general.bytes), 'the real pass, not the general one').toBe(false);
    await s.addHours(T.secondSaturday - T.firstSaturday - 3);
    await s.tab('Табло').click();
    const later = await grab();
    expect(later.name, 'on the next Saturday the story is still the latest landed flight').toBe('okoshki-subboty-01.png');
    expect(later.bytes.equals(landed.bytes)).toBe(true);
  });

  // «Сверка», пункт 7 (195f5b3): the landed pass is drawn from the flight's times, baggage and language; the logbook is
  // not on it. Pictures are compared as bytes only.
  test('the landed pass changes with a new baggage item and with the language, not with a logbook answer', async ({ page }) => {
    await noShareSheet(page);
    await stubInstagram(page);
    const coarse = await isCoarse(page);
    const grab = async () => {
      await s.tab(/^(Табло|Board)$/).click();
      const ig = igIn(onBoard(page));
      const [d] = await Promise.all([page.waitForEvent('download'), coarse ? ig.click() : pressHidden(ig)]);
      for (const t of page.context().pages()) if (t !== page) await t.close();
      return pictureOf(d);
    };
    const s = await openStarted(page, T.firstSaturday);
    await s.button('Взлёт').click();
    await s.app.getByRole('textbox', { name: 'Сдать в багаж' }).fill('рецепт хлеба');
    await s.button('Сдать').click();
    await s.addHours(3);
    await s.button('Посадка').click();
    await s.button(/Поднять шторку/).click();
    await s.app.locator('#ta').waitFor();
    const landed = await grab();

    await s.tab('Рейс').click();
    const shade = s.button(/Поднять шторку/);
    if (await shade.isVisible()) await shade.click();
    await s.app.locator('#ta').fill('ответ в журнал');
    await s.button('Дальше').click();
    const afterLog = await grab();
    expect(afterLog.bytes.equals(landed.bytes), 'a logbook answer is not on the pass').toBe(true);

    await s.tab(/Багаж/).click();
    await s.app.getByRole('textbox', { name: 'Сдать в багаж' }).fill('счёт матча');
    await s.button('Сдать').click();
    await expect(s.tab(/Багаж/)).toHaveText('Багаж2');
    const moreBags = await grab();
    expect(moreBags.bytes.equals(afterLog.bytes), 'a new baggage item makes a new pass').toBe(false);

    await s.langButton('en').click();
    const english = await grab();
    expect(english.name).toBe('okoshki-subboty-01.png');
    expect(english.bytes.equals(moreBags.bytes), 'the English pass is a new picture').toBe(false);
  });
});
