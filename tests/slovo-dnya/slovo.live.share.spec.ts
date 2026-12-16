import { test, expect } from '../../src/fixtures/test';
import { releasedAfter16Dec } from '../../src/utils/release';
import type { Page } from '@playwright/test';
import { ROUTES } from '../../src/data/routes';
import { SlovoPage } from '../../src/pages/SlovoPage';
import { at } from '../../src/utils/dates';
import { copiedSoFar, fakeShareSheet, instagramOnComputer, isCoarse, noShareSheet, SHARE_LABELS, sharedSoFar, telegramOnClick, tgMessage } from '../../src/utils/share';

/**
 * «Поделиться» on the REAL «Слово дня» (in production since 15d8711, stand 8025185): «Телеграм» (#shTg), «Инстаграм»
 * (#shIg, touch screens only), «Ещё» / «Ссылка» (#shMore) in a row under the panel. Spoiler-safe: only the closed cover
 * before 1 January 2027, where the message is the calendar's line and the story picture is the cover. No phrase exists
 * on screen there.
 */
const LINE = {
  ru: '«Слово дня» — отрывной календарь на 2027 год: каждый день новый листок с вдохновляющей фразой и милой иллюстрацией.',
  en: 'Word of the Day: a tear-off calendar for 2027. A new page every day, with an inspiring phrase and a cute illustration.',
};
const SITE = { ru: 'https://okoshki.space/slovo-dnya/', en: 'https://okoshki.space/slovo-dnya/?lang=en' };
const tg = (page: Page) => page.locator('#shTg');
const ig = (page: Page) => page.locator('#shIg');
const more = (page: Page) => page.locator('#shMore');

async function openCover(page: Page, lang?: 'ru' | 'en') {
  await page.clock.install({ time: at(2026, 12, 15) });
  const slovo = new SlovoPage(page, ROUTES.slovo);
  await slovo.open({ lang });
  await slovo.ready();
  await expect(slovo.cover, 'still the closed cover').toHaveCount(1);
  return slovo;
}

test.describe('Слово дня (live) · «Поделиться» on the cover @e2e', () => {
  test.use({ reducedMotion: 'reduce' });

  for (const lang of ['ru', 'en'] as const)
    test(`${lang.toUpperCase()}: three labelled buttons, and Telegram gets the calendar’s line with the real address`, async ({ page }) => {
      await fakeShareSheet(page);
      await openCover(page, lang);
      const L = SHARE_LABELS[lang];
      await expect(tg(page)).toHaveText(L.tg);
      await expect(ig(page)).toHaveText(L.ig);
      await expect(more(page)).toHaveText(L.more);
      await expect(tg(page)).toBeVisible();
      await expect(more(page)).toBeVisible();
      if (await isCoarse(page)) await expect(ig(page), 'Instagram on a touch screen').toBeVisible();
      else await expect(ig(page), 'no Instagram on a computer (619178d)').toBeHidden();
      await expect(tg(page)).toHaveAttribute('target', '_blank');
      await expect(tg(page)).toHaveAttribute('rel', /noopener/);
      const href = tgMessage((await tg(page).getAttribute('href'))!);
      expect([href.base, href.text]).toEqual(['https://t.me/share/url', null]);
      expect(href.url).toBe(`${LINE[lang]}\n\n${SITE[lang]}`);
      expect((await telegramOnClick(page, tg(page))).url).toBe(`${LINE[lang]}\n\n${SITE[lang]}`);
      await expect(page.locator('#stack .page a.tg, #favn, #shr, #shm')).toHaveCount(0);
    });

  test('«Ещё» hands the share sheet the same message', async ({ page }) => {
    await fakeShareSheet(page);
    await openCover(page, 'ru');
    await more(page).click();
    await expect.poll(() => sharedSoFar(page)).toEqual([expect.objectContaining({ text: `${LINE.ru}\n\n${SITE.ru}` })]);
  });

  test('without a share sheet «Ещё» reads «Ссылка» (from the release of stand ff880bf: still «Ещё») and copies the real address', async ({ page, clipboard }) => {
    void clipboard;
    const label = (await releasedAfter16Dec('slovo')) ? SHARE_LABELS.ru.more : SHARE_LABELS.ru.link;
    await noShareSheet(page);
    await openCover(page, 'ru');
    await expect(more(page)).toHaveText(label);
    await more(page).click();
    await expect(more(page)).toHaveText(SHARE_LABELS.ru.copied);
    expect(await copiedSoFar(page)).toEqual([SITE.ru]);
  });

  test('«Инстаграм»: the cover as a 1080×1920 PNG, by the share sheet on a phone, saved plus instagram.com on a computer', async ({ page }) => {
    await fakeShareSheet(page);
    await openCover(page, 'ru');
    if (await isCoarse(page)) {
      await ig(page).click();
      await expect.poll(() => sharedSoFar(page), { timeout: 15_000 }).toHaveLength(1);
      expect((await sharedSoFar(page))[0].files).toEqual([{ name: 'slovo-dnya.png', type: 'image/png', width: 1080, height: 1920 }]);
    } else {
      const { picture, tab, labels } = await instagramOnComputer(page, ig(page));
      expect([picture.name, picture.type, picture.width, picture.height]).toEqual(['slovo-dnya.png', 'image/png', 1080, 1920]);
      expect(tab).toMatch(/^https:\/\/www\.instagram\.com\/?$/);
      expect(labels, 'the button said the picture was saved').toContain(SHARE_LABELS.ru.saved);
    }
  });
});
