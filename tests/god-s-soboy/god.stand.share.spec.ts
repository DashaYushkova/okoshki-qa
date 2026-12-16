import { test, expect } from '../../src/fixtures/test';
import { horizontalOverflow } from '../../src/utils/layout';
import { copiedSoFar, expectThreeButtons, fakeShareSheet, instagramOnComputer, isCoarse, noShareSheet, pictureOf, SHARE_LABELS, sharedSoFar, storyGrabber } from '../../src/utils/share';
import { answerDoor, jan, openStand } from './helpers';

/**
 * «Поделиться» (site 1f6a2fa, stand; Dasha, 10 Dec 2026, 21:01): a card with «Телеграм», «Инстаграм», «Ещё». The story
 * picture is the calendar's cover, 1080×1920, never the answers. Phones and computers take different paths for
 * «Инстаграм», so each project checks its own.
 */
const LINE = {
  ru: '«Год с собой» — 365 окон, ежедневно: вопросы к себе на целый год, каждый день с новой стороны.',
  en: 'A Year With Yourself: 365 windows, one a day. A year of questions for yourself, each day from a new angle.',
};
const SITE = { ru: 'https://okoshki.space/god-s-soboy/', en: 'https://okoshki.space/god-s-soboy/?lang=en' };
const card = (page: import('@playwright/test').Page) => page.locator('.card:has([data-sh])');

test.describe('Год с собой · «Поделиться» @e2e', () => {
  test.use({ reducedMotion: 'reduce' });

  for (const lang of ['ru', 'en'] as const)
    test(`${lang.toUpperCase()}: a card with the three buttons and the Telegram message`, async ({ page }) => {
      await fakeShareSheet(page);
      await openStand(page, 5, { lang });
      await expect(card(page).locator('h3')).toHaveText(lang === 'ru' ? 'Поделиться' : 'Share');
      // 1c4509d; since 619178d a computer (no Instagram there) shows it without the part about the story
      const full = lang === 'ru'
        ? 'Отправь друзьям ссылку на календарь или выложи картинку в сторис. Твои ответы при этом никуда не отправляются.'
        : 'Send friends a link to the calendar, or post a picture to your story. Your answers stay where they are.';
      const short = lang === 'ru'
        ? 'Отправь друзьям ссылку на календарь. Твои ответы при этом никуда не отправляются.'
        : 'Send friends a link to the calendar. Your answers stay where they are.';
      await expect(card(page).locator('p').first()).toHaveText((await isCoarse(page)) ? full : short, { useInnerText: true });
      await expectThreeButtons(card(page), lang, { line: LINE[lang], site: SITE[lang] });
    });

  test('«Ещё» hands the share sheet the same message', async ({ page }) => {
    await fakeShareSheet(page);
    await openStand(page, 5);
    await card(page).locator('[data-sh=more]').click();
    await expect.poll(() => sharedSoFar(page)).toEqual([expect.objectContaining({ text: `${LINE.ru}\n\n${SITE.ru}` })]);
  });

  test('without a share sheet «Ещё» stays «Ещё» and copies the address, no «Ссылка» on the page (ff880bf)', async ({ page, clipboard }) => {
    void clipboard;
    await noShareSheet(page);
    await openStand(page, 5);
    const more = card(page).locator('[data-sh=more]');
    await expect(more).toHaveText(SHARE_LABELS.ru.more);
    await more.click();
    await expect(more).toHaveText(SHARE_LABELS.ru.copied);
    expect(await copiedSoFar(page)).toContain(SITE.ru);
    await expect(page.getByRole('button', { name: /^(Ссылка|Link)$/ }), 'no «Ссылка» label left (ff880bf)').toHaveCount(0);
    await expect(more).toHaveText(SHARE_LABELS.ru.more, { timeout: 5000 });
  });

  test('«Инстаграм»: the cover as a 1080×1920 story, by the share sheet on a phone, saved plus instagram.com on a computer', async ({ page }) => {
    await fakeShareSheet(page, { files: true });
    await openStand(page, 5);
    const ig = card(page).locator('[data-sh=ig]');
    if (await isCoarse(page)) {
      await ig.click();
      await expect.poll(() => sharedSoFar(page)).toHaveLength(1);
      const [s] = await sharedSoFar(page);
      expect(s.files).toEqual([{ name: 'okoshki-god-s-soboy.jpg', type: 'image/jpeg', width: 1080, height: 1920 }]);
    } else {
      const { picture, tab, labels } = await instagramOnComputer(page, ig);
      expect(picture).toEqual(expect.objectContaining({ name: 'okoshki-god-s-soboy.jpg', type: 'image/jpeg', width: 1080, height: 1920 }));
      expect(tab).toMatch(/^https:\/\/www\.instagram\.com\/?$/);
      expect(labels, 'the button said the picture was saved').toContain(SHARE_LABELS.ru.saved);
      expect(await sharedSoFar(page), 'a computer does not use the share sheet for Instagram').toEqual([]);
    }
  });

  test('a phone whose share sheet takes no files saves the picture instead', async ({ page }) => {
    await fakeShareSheet(page, { files: false });
    await openStand(page, 5);
    test.skip(!(await isCoarse(page)), 'a phone path');
    const ig = card(page).locator('[data-sh=ig]');
    const [download] = await Promise.all([page.waitForEvent('download'), ig.click()]);
    expect(await pictureOf(download)).toEqual(expect.objectContaining({ name: 'okoshki-god-s-soboy.jpg', width: 1080, height: 1920 }));
    await expect(ig).toHaveText(SHARE_LABELS.ru.saved);
  });

  test('nothing of the visitor goes out: the message and the picture are the same with and without answers', async ({ page }) => {
    await noShareSheet(page);
    const god = await openStand(page, 5);
    const picture = await storyGrabber(page, card(page).locator('[data-sh=ig]'));
    const before = await card(page).locator('[data-sh=tg]').getAttribute('href');
    const p1 = await picture();
    await answerDoor(god, jan(2), 'очень личный ответ');
    await expect(card(page).locator('[data-sh=tg]')).toHaveAttribute('href', before!);
    expect(decodeURIComponent(before!)).not.toContain('личный');
    expect((await picture()).equals(p1), 'the same picture').toBe(true);
  });

  test('at 320 px the three buttons stay inside the card and nothing sticks out', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 700 });
    await openStand(page, 5);
    const box = await card(page).boundingBox();
    for (const b of await card(page).locator('[data-sh]:visible').all()) { // no Instagram on a computer (619178d)
      const r = (await b.boundingBox())!;
      expect(r.x).toBeGreaterThanOrEqual(box!.x - 0.5);
      expect(r.x + r.width).toBeLessThanOrEqual(box!.x + box!.width + 0.5);
      expect(await b.evaluate((e) => e.scrollWidth <= e.clientWidth + 1), 'the label fits').toBe(true);
    }
    expect(await horizontalOverflow(page)).toEqual([]);
  });
});
