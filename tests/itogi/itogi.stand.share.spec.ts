import { test, expect } from '../../src/fixtures/test';
import { ROUTES } from '../../src/data/routes';
import { at } from '../../src/utils/dates';
import { horizontalOverflow } from '../../src/utils/layout';
import { copiedSoFar, expectThreeButtons, fakeShareSheet, instagramOnComputer, isCoarse, noShareSheet, SHARE_LABELS, sharedSoFar, storyGrabber } from '../../src/utils/share';
import { openItogi, SPOILER_SAFE } from './helpers';

/**
 * «Поделиться» on the «Итоги» stand (site 1f6a2fa; Dasha, 10 Dec 2026, 21:01): the card with «Телеграм», «Инстаграм»,
 * «Ещё», the cover as the story picture. The page holds the real questions, so the usual «Итоги» rules hold: no
 * traces, screenshots or video, only window 1 is opened, nothing from a window is read. The picture's pixels are
 * compared as bytes and never attached.
 */
test.use({ ...SPOILER_SAFE, reducedMotion: 'reduce' });
const DAY = at(2026, 12, 8);
const LINE = {
  ru: '«Итоги года» — 31 окно до Нового года: по вопросу в день, чтобы спокойно оглянуться на прожитый год.',
  en: 'Year in Review: 31 windows until New Year’s, one question a day to look back on your year at your own pace.',
};
const SITE = 'https://okoshki.space/itogi/';
const SITE_EN = 'https://okoshki.space/itogi/?lang=en';
const open = (page: import('@playwright/test').Page, lang: 'ru' | 'en' = 'ru') => openItogi(page, DAY, { lang, path: ROUTES.standItogi });
const shr = (page: import('@playwright/test').Page) => page.locator('#shr');

test.describe('Итоги · stand «Поделиться» @e2e', () => {
  for (const lang of ['ru', 'en'] as const)
    test(`${lang.toUpperCase()}: three buttons and the Telegram message`, async ({ page }) => {
      await fakeShareSheet(page);
      await open(page, lang);
      await expectThreeButtons(shr(page), lang, { line: LINE[lang], site: lang === 'ru' ? SITE : SITE_EN });
      // 1c4509d; since 619178d a computer (no Instagram there) shows it without the part about the story
      const full = lang === 'ru' ? 'Отправь друзьям ссылку на календарь или выложи картинку в сторис. Твои ответы при этом никуда не отправляются.' : 'Send friends a link to the calendar, or post a picture to your story. Your answers stay where they are.';
      const short = lang === 'ru' ? 'Отправь друзьям ссылку на календарь. Твои ответы при этом никуда не отправляются.' : 'Send friends a link to the calendar. Your answers stay where they are.';
      await expect(page.locator('[data-i=tgP]')).toHaveText((await isCoarse(page)) ? full : short, { useInnerText: true });
    });

  test('«Ещё» hands the share sheet the same message', async ({ page }) => {
    await fakeShareSheet(page);
    await open(page);
    await shr(page).locator('[data-sh=more]').click();
    await expect.poll(() => sharedSoFar(page)).toEqual([expect.objectContaining({ text: `${LINE.ru}\n\n${SITE}` })]);
  });

  test('without a share sheet «Ещё» reads «Ссылка» and copies the address', async ({ page, clipboard }) => {
    void clipboard;
    await noShareSheet(page);
    await open(page);
    const more = shr(page).locator('[data-sh=more]');
    await expect(more).toHaveText(SHARE_LABELS.ru.link);
    await more.click();
    await expect(more).toHaveText(SHARE_LABELS.ru.copied);
    expect(await copiedSoFar(page)).toEqual([SITE]);
  });

  test('«Инстаграм»: the cover as a 1080×1920 JPEG, by the share sheet on a phone, saved plus instagram.com on a computer', async ({ page }) => {
    await fakeShareSheet(page);
    await open(page);
    const ig = shr(page).locator('[data-sh=ig]');
    if (await isCoarse(page)) {
      await ig.click();
      await expect.poll(() => sharedSoFar(page)).toHaveLength(1);
      expect((await sharedSoFar(page))[0].files).toEqual([{ name: 'okoshki-itogi.jpg', type: 'image/jpeg', width: 1080, height: 1920 }]);
    } else {
      const { picture, tab, labels } = await instagramOnComputer(page, ig);
      expect([picture.name, picture.type, picture.width, picture.height]).toEqual(['okoshki-itogi.jpg', 'image/jpeg', 1080, 1920]);
      expect(tab).toMatch(/^https:\/\/www\.instagram\.com\/?$/);
      expect(labels, 'the button said the picture was saved').toContain(SHARE_LABELS.ru.saved);
    }
  });

  test('an answer in window 1 changes neither the message nor the picture', async ({ page }) => {
    await noShareSheet(page);
    const it = await open(page);
    const grab = await storyGrabber(page, shr(page).locator('[data-sh=ig]'));
    const href = await shr(page).locator('[data-sh=tg]').getAttribute('href');
    const before = await grab();
    await it.openDoor(1);
    await page.locator('#sheet textarea[data-i], #sheet input[type=text][data-i]').first().fill('личный ответ стенда');
    await page.keyboard.press('Escape');
    await expect(page.locator('#veil.on')).toHaveCount(0);
    await expect(shr(page).locator('[data-sh=tg]')).toHaveAttribute('href', href!);
    expect((await grab()).equals(before), 'the same picture').toBe(true);
  });

  test('at 320 px the buttons fit and nothing sticks out', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 700 });
    await open(page);
    for (const b of await shr(page).locator('[data-sh]').all()) expect(await b.evaluate((e) => e.scrollWidth <= e.clientWidth + 1), 'a label fits').toBe(true);
    expect(await horizontalOverflow(page)).toEqual([]);
  });
});
