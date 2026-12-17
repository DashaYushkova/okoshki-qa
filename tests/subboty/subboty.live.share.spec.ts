import { test, expect } from '../../src/fixtures/test';
import { releasedAfter16Dec } from '../../src/utils/release';
import type { Page } from '@playwright/test';
import { ROUTES } from '../../src/data/routes';
import { SubbotyPage } from '../../src/pages/SubbotyPage';
import { at } from '../../src/utils/dates';
import { copiedSoFar, expectThreeButtons, fakeShareSheet, instagramOnComputer, isCoarse, noShareSheet, pictureOf, pressHidden, SHARE_LABELS, sharedSoFar, stubInstagram, telegramOnClick } from '../../src/utils/share';

/**
 * «Поделиться» on the REAL «Офлайн-субботы» (in production since 15d8711, stand 8025185): on the cover under «Как это
 * работает» and in the board's «Копия ответов и напоминание» card. Before the first boarding the story picture is the
 * general pass of flight 01. Spoiler-safe: the clock stays in December 2026, nothing is flown, no logbook is opened.
 */
const LINE = {
  ru: '«Офлайн-субботы» — каждую субботу 2027 года телефон в режиме полёта, а вечером короткий бортовой журнал: как прошёл день без сети.',
  en: 'Offline Saturdays: every Saturday in 2027, your phone goes into airplane mode, and in the evening there’s a short flight log about how the day went offline.',
};
const SITE = { ru: 'https://okoshki.space/subboty/', en: 'https://okoshki.space/subboty/?lang=en' };
const onCover = (page: Page) => page.locator('section.card:has(button[data-act=start]) .shr');
const onBoard = (page: Page) => page.locator('section.card.set .shr');

async function openReal(page: Page, lang?: 'ru' | 'en') {
  await page.clock.install({ time: at(2026, 12, 20, 12) });
  const s = new SubbotyPage(page, ROUTES.subboty);
  await s.open({ lang });
  await s.closeGuide();
  return s;
}

test.describe('Офлайн-субботы (live) · «Поделиться» @e2e', () => {
  test.use({ reducedMotion: 'reduce' });

  for (const lang of ['ru', 'en'] as const)
    test(`${lang.toUpperCase()}: on the cover, three buttons and a Telegram message with the real address`, async ({ page }) => {
      await fakeShareSheet(page);
      await openReal(page, lang);
      const root = onCover(page);
      await expectThreeButtons(root, lang, { line: LINE[lang], site: SITE[lang] });
      const how = page.locator('section.card:has(button[data-act=start]) [data-act=how]');
      expect((await root.boundingBox())!.y, 'below «Как это работает»').toBeGreaterThan((await how.boundingBox())!.y);
      expect((await telegramOnClick(page, root.locator('[data-sh=tg]'))).url).toBe(`${LINE[lang]}\n\n${SITE[lang]}`);
    });

  for (const lang of ['ru', 'en'] as const)
    test(`${lang.toUpperCase()}: in «Копия ответов и напоминание» on the board`, async ({ page }) => {
      await fakeShareSheet(page);
      const s = await openReal(page, lang);
      await s.start();
      await s.tab(lang === 'ru' ? 'Табло' : /^Board$/).click();
      await expectThreeButtons(onBoard(page), lang, { line: LINE[lang], site: SITE[lang] });
    });

  test('«Ещё» hands the share sheet the same message', async ({ page }) => {
    await fakeShareSheet(page);
    await openReal(page);
    await onCover(page).locator('[data-sh=more]').click();
    await expect.poll(() => sharedSoFar(page)).toEqual([expect.objectContaining({ text: `${LINE.ru}\n\n${SITE.ru}` })]);
  });

  test('without a share sheet «Ещё» reads «Ссылка» (from the release of stand ff880bf: still «Ещё») and copies the real address', async ({ page, clipboard }) => {
    void clipboard;
    const label = (await releasedAfter16Dec('subboty')) ? SHARE_LABELS.ru.more : SHARE_LABELS.ru.link;
    await noShareSheet(page);
    await openReal(page);
    const more = onCover(page).locator('[data-sh=more]');
    await expect(more).toHaveText(label);
    await more.click();
    await expect(more).toHaveText(SHARE_LABELS.ru.copied);
    expect(await copiedSoFar(page)).toEqual([SITE.ru]);
  });

  test('«Инстаграм» before the first boarding: flight 01’s general pass, 1080×1920', async ({ page }) => {
    await fakeShareSheet(page);
    await openReal(page);
    const ig = onCover(page).locator('[data-sh=ig]');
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
});

// «Сверка», пункт 7 (195f5b3, in production since 15d8711): after a real landing the story picture is that flight's pass,
// not the general one. Spoiler-safe: the flight is flown on 2 January 2027 but the shade is not raised (no logbook,
// no surprise), and the pictures are compared as bytes only.
test.describe('Офлайн-субботы (live) · the story picture after a landing @e2e', () => {
  test.use({ reducedMotion: 'reduce' });

  test('after the landing on 2 January the story is flight 01’s own pass, not the general one', async ({ page }) => {
    await noShareSheet(page);
    await stubInstagram(page);
    const coarse = await isCoarse(page);
    await page.clock.install({ time: at(2027, 1, 2, 9, 15) });
    const s = new SubbotyPage(page, ROUTES.subboty);
    await s.open();
    await s.closeGuide();
    const grab = async () => {
      await s.tab('Табло').click();
      const ig = onBoard(page).locator('[data-sh=ig]');
      const [d] = await Promise.all([page.waitForEvent('download'), coarse ? ig.click() : pressHidden(ig)]);
      for (const t of page.context().pages()) if (t !== page) await t.close();
      return pictureOf(d);
    };
    await s.start();
    await s.button('Взлёт').click();
    const general = await grab();
    expect([general.name, general.width, general.height]).toEqual(['okoshki-subboty-01.png', 1080, 1920]);
    await page.clock.fastForward('06:00:00');
    await s.reload();
    await s.tab('Рейс').click();
    await s.button('Посадка').click();
    await expect(s.passTime('Посадка: 15:15')).toBeVisible();
    const landed = await grab();
    expect([landed.name, landed.width, landed.height]).toEqual(['okoshki-subboty-01.png', 1080, 1920]);
    expect(landed.bytes.equals(general.bytes), 'the landed flight’s own pass').toBe(false);
  });
});
