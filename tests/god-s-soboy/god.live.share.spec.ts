import { test, expect } from '../../src/fixtures/test';
import { releasedAfter16Dec } from '../../src/utils/release';
import type { Page } from '@playwright/test';
import { ROUTES } from '../../src/data/routes';
import { GodPage } from '../../src/pages/GodPage';
import { at } from '../../src/utils/dates';
import { copiedSoFar, expectThreeButtons, fakeShareSheet, instagramOnComputer, isCoarse, noShareSheet, SHARE_LABELS, sharedSoFar, telegramOnClick } from '../../src/utils/share';

/**
 * «Поделиться» on the REAL «Год с собой» (in production since 15d8711, stand 8025185; Dasha, 11 Dec 2026, 13:11:
 * «выкладываем!»). The same card as on the stand: «Телеграм», «Инстаграм» (touch screens only), «Ещё» / «Ссылка»; the
 * message and the story picture (the cover) carry nothing of the visitor. Spoiler-safe: the clock stays before launch.
 * What production shows is written here on its own, so a stand change waits for its release (see the stand's share spec).
 */
const LINE = {
  ru: '«Год с собой» — 365 окон, ежедневно: вопросы к себе на целый год, каждый день с новой стороны.',
  en: 'A Year With Yourself: 365 windows, one a day. A year of questions for yourself, each day from a new angle.',
};
const SITE = { ru: 'https://okoshki.space/god-s-soboy/', en: 'https://okoshki.space/god-s-soboy/?lang=en' };
const card = (page: Page) => page.locator('.card:has([data-sh])');

async function openReal(page: Page, lang?: 'ru' | 'en') {
  await page.clock.install({ time: at(2026, 12, 15) });
  const god = new GodPage(page, ROUTES.god);
  await god.open({ lang });
  return god;
}

test.describe('Год с собой (live) · «Поделиться» @e2e', () => {
  test.use({ reducedMotion: 'reduce' });

  for (const lang of ['ru', 'en'] as const)
    test(`${lang.toUpperCase()}: the card, its three buttons and a Telegram message with the real address`, async ({ page }) => {
      await fakeShareSheet(page);
      await openReal(page, lang);
      await expect(card(page).locator('h3')).toHaveText(lang === 'ru' ? 'Поделиться' : 'Share');
      const full = lang === 'ru'
        ? 'Отправь друзьям ссылку на календарь или выложи картинку в сторис. Твои ответы при этом никуда не отправляются.'
        : 'Send friends a link to the calendar, or post a picture to your story. Your answers stay where they are.';
      const short = lang === 'ru'
        ? 'Отправь друзьям ссылку на календарь. Твои ответы при этом никуда не отправляются.'
        : 'Send friends a link to the calendar. Your answers stay where they are.';
      await expect(card(page).locator('p').first()).toHaveText((await isCoarse(page)) ? full : short, { useInnerText: true });
      await expectThreeButtons(card(page), lang, { line: LINE[lang], site: SITE[lang] });
      expect((await telegramOnClick(page, card(page).locator('[data-sh=tg]'))).url).toBe(`${LINE[lang]}\n\n${SITE[lang]}`);
    });

  test('«Ещё» hands the share sheet the same message', async ({ page }) => {
    await fakeShareSheet(page);
    await openReal(page);
    await card(page).locator('[data-sh=more]').click();
    await expect.poll(() => sharedSoFar(page)).toEqual([expect.objectContaining({ text: `${LINE.ru}\n\n${SITE.ru}` })]);
  });

  test('without a share sheet «Ещё» reads «Ссылка» (from the release of stand ff880bf: still «Ещё») and copies the real address', async ({ page, clipboard }) => {
    void clipboard;
    const label = (await releasedAfter16Dec('god')) ? SHARE_LABELS.ru.more : SHARE_LABELS.ru.link;
    await noShareSheet(page);
    await openReal(page);
    const more = card(page).locator('[data-sh=more]');
    await expect(more).toHaveText(label);
    await more.click();
    await expect(more).toHaveText(SHARE_LABELS.ru.copied);
    expect(await copiedSoFar(page)).toEqual([SITE.ru]);
  });

  test('«Инстаграм»: the cover as a 1080×1920 story, by the share sheet on a phone, saved plus instagram.com on a computer', async ({ page }) => {
    await fakeShareSheet(page, { files: true });
    await openReal(page);
    const ig = card(page).locator('[data-sh=ig]');
    if (await isCoarse(page)) {
      await ig.click();
      await expect.poll(() => sharedSoFar(page)).toHaveLength(1);
      expect((await sharedSoFar(page))[0].files).toEqual([{ name: 'okoshki-god-s-soboy.jpg', type: 'image/jpeg', width: 1080, height: 1920 }]);
    } else {
      const { picture, tab, labels } = await instagramOnComputer(page, ig);
      expect([picture.name, picture.type, picture.width, picture.height]).toEqual(['okoshki-god-s-soboy.jpg', 'image/jpeg', 1080, 1920]);
      expect(tab).toMatch(/^https:\/\/www\.instagram\.com\/?$/);
      expect(labels, 'the button said the picture was saved').toContain(SHARE_LABELS.ru.saved);
    }
  });
});
