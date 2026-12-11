import { test, expect } from '../../src/fixtures/test';
import type { Page } from '@playwright/test';
import { BASE_URL, ITOGI_URL } from '../../src/config/env';
import { at } from '../../src/utils/dates';
import { copiedSoFar, expectThreeButtons, fakeShareSheet, instagramOnComputer, isCoarse, noShareSheet, SHARE_LABELS, sharedSoFar } from '../../src/utils/share';
import { openItogi, SPOILER_SAFE } from './helpers';

/**
 * «Поделиться» on the REAL «Итоги» at okoshki.space/itogi/ (in production since 15d8711, stand 8025185): «Телеграм»,
 * «Инстаграм» (touch screens only), «Ещё» / «Ссылка», the cover as the story picture. The usual «Итоги» rules hold: no
 * traces, screenshots or video, no window is opened, nothing from a window is read; the picture is checked by name and
 * size only. The original at dashayushkova.github.io/itogi/ did not get these buttons, so this runs only where «Итоги»
 * is the okoshki.space copy.
 */
test.use({ ...SPOILER_SAFE, reducedMotion: 'reduce' });
const LINE = {
  ru: '«Итоги года» — 31 окно до Нового года: по вопросу в день, чтобы спокойно оглянуться на прожитый год.',
  en: 'Year in Review: 31 windows until New Year’s, one question a day to look back on your year at your own pace.',
};
const SITE = { ru: 'https://okoshki.space/itogi/', en: 'https://okoshki.space/itogi/?lang=en' };
const open = (page: Page, lang: 'ru' | 'en' = 'ru') => openItogi(page, at(2026, 12, 15), { lang });
const shr = (page: Page) => page.locator('#shr');

test.describe('Итоги · «Поделиться» @e2e', () => {
  test.skip(new URL(ITOGI_URL).origin !== new URL(BASE_URL).origin, 'only the okoshki.space copy has the share buttons');

  for (const lang of ['ru', 'en'] as const)
    test(`${lang.toUpperCase()}: three buttons and a Telegram message with the real address`, async ({ page }) => {
      await fakeShareSheet(page);
      await open(page, lang);
      await expectThreeButtons(shr(page), lang, { line: LINE[lang], site: SITE[lang] });
      const full = lang === 'ru' ? 'Отправь друзьям ссылку на календарь или выложи картинку в сторис. Твои ответы при этом никуда не отправляются.' : 'Send friends a link to the calendar, or post a picture to your story. Your answers stay where they are.';
      const short = lang === 'ru' ? 'Отправь друзьям ссылку на календарь. Твои ответы при этом никуда не отправляются.' : 'Send friends a link to the calendar. Your answers stay where they are.';
      await expect(page.locator('[data-i=tgP]')).toHaveText((await isCoarse(page)) ? full : short, { useInnerText: true });
    });

  test('«Ещё» hands the share sheet the same message', async ({ page }) => {
    await fakeShareSheet(page);
    await open(page);
    await shr(page).locator('[data-sh=more]').click();
    await expect.poll(() => sharedSoFar(page)).toEqual([expect.objectContaining({ text: `${LINE.ru}\n\n${SITE.ru}` })]);
  });

  test('without a share sheet «Ещё» reads «Ссылка» and copies the real address', async ({ page, clipboard }) => {
    void clipboard;
    await noShareSheet(page);
    await open(page);
    const more = shr(page).locator('[data-sh=more]');
    await expect(more).toHaveText(SHARE_LABELS.ru.link);
    await more.click();
    await expect(more).toHaveText(SHARE_LABELS.ru.copied);
    expect(await copiedSoFar(page)).toEqual([SITE.ru]);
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
});
