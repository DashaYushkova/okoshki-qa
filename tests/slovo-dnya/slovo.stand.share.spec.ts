import { test, expect } from '../../src/fixtures/test';
import type { Page } from '@playwright/test';
import { horizontalOverflow } from '../../src/utils/layout';
import { copiedSoFar, fakeShareSheet, instagramOnComputer, isCoarse, noShareSheet, SHARE_LABELS, sharedSoFar, storyGrabber, telegramOnClick, tgMessage } from '../../src/utils/share';
import { openStand } from './helpers';

/**
 * «Поделиться» in «Слово дня» (site 504fec2, e801059, 94f2d9d, cb75206; Dasha, 10 Dec 2026): a second row under the
 * panel, «Телеграм» (#shTg), «Инстаграм» (#shIg), «Ещё» (#shMore). The message is the phrase on top, an empty line and
 * the address; on the cover, the calendar's line instead of a phrase. The story picture is the page on top, 1080×1920,
 * slovo-dnya.png. Stand phrases are placeholders, so reading them here spoils nothing.
 */
const LINE = {
  ru: '«Слово дня» — отрывной календарь на 2027 год: каждый день новый листок с вдохновляющей фразой и милой иллюстрацией.',
  en: 'Word of the Day: a tear-off calendar for 2027. A new page every day, with an inspiring phrase and a cute illustration.',
};
const SITE = { ru: 'https://okoshki.space/slovo-dnya/', en: 'https://okoshki.space/slovo-dnya/?lang=en' };
const tg = (page: Page) => page.locator('#shTg');
const ig = (page: Page) => page.locator('#shIg');
const more = (page: Page) => page.locator('#shMore');
/** The phrase on the page on top, as one line, the way the page shares it (the key word in capitals). */
const phraseOnTop = (page: Page, lang: 'ru' | 'en') =>
  page.locator('#stack .page:not(.fly)').evaluate((el, l) => {
    const g = (q: string) => el.querySelector(q)?.textContent ?? '';
    return [g('.pre'), g('.key').toLocaleUpperCase(l), g('.post')].join(' ').replace(/\s+/g, ' ').trim();
  }, lang);

test.describe('Слово дня · «Поделиться» @e2e', () => {
  test.use({ reducedMotion: 'reduce' });

  for (const lang of ['ru', 'en'] as const)
    test(`${lang.toUpperCase()}: three buttons in a row of their own, labelled, with icons`, async ({ page }) => {
      await fakeShareSheet(page);
      await openStand(page, 5, { lang, idx: 2 });
      const L = SHARE_LABELS[lang];
      await expect(tg(page)).toHaveText(L.tg);
      await expect(ig(page)).toHaveText(L.ig);
      await expect(more(page)).toHaveText(L.more);
      // since 619178d «Инстаграм» shows only where there is a touch pointer
      const coarse = await isCoarse(page);
      const shown = coarse ? [tg(page), ig(page), more(page)] : [tg(page), more(page)];
      if (!coarse) await expect(ig(page), 'no Instagram on a computer').toBeHidden();
      for (const b of [tg(page), ig(page), more(page)]) await expect(b.locator('svg')).toHaveAttribute('aria-hidden', 'true');
      for (const b of shown) await expect(b).toBeVisible();
      await expect(tg(page)).toHaveAttribute('target', '_blank');
      await expect(tg(page)).toHaveAttribute('rel', /noopener/);
      const ys = await Promise.all([...shown, page.locator('#back')].map(async (b) => Math.round((await b.boundingBox())!.y)));
      expect(new Set(ys.slice(0, -1)).size, 'the share buttons sit on one line').toBe(1);
      expect(ys[0], 'below the panel buttons').toBeGreaterThan(ys[ys.length - 1]);
      // the panel: four round buttons, then the share row (504fec2); no Telegram link on the sheet any more, no counter
      expect(await page.locator('#back, #favs, #snd, #thm, #shTg, #shIg, #shMore').count()).toBe(7);
      await expect(page.locator('#stack .page a.tg, #favn, #shr, #shm')).toHaveCount(0);
    });

  for (const lang of ['ru', 'en'] as const)
    test(`${lang.toUpperCase()}: Telegram gets the phrase on top, an empty line and the address, and follows the sheet`, async ({ page }) => {
      const slovo = await openStand(page, 5, { lang, idx: 2 });
      const phrase = await phraseOnTop(page, lang);
      expect(phrase.length).toBeGreaterThan(3);
      const msg = await telegramOnClick(page, tg(page));
      expect([msg.base, msg.text]).toEqual(['https://t.me/share/url', null]);
      expect(msg.url).toBe(`${phrase}\n\n${SITE[lang]}`);
      // the next sheet: the message follows it
      await slovo.tearByKey();
      const next = await phraseOnTop(page, lang);
      expect(next).not.toBe(phrase);
      expect((await telegramOnClick(page, tg(page))).url).toBe(`${next}\n\n${SITE[lang]}`);
    });

  for (const lang of ['ru', 'en'] as const)
    test(`${lang.toUpperCase()}: on the cover Telegram gets the calendar’s line, an empty line and the address`, async ({ page }) => {
      await openStand(page, 5, { lang, idx: -1 });
      expect((await telegramOnClick(page, tg(page))).url).toBe(`${LINE[lang]}\n\n${SITE[lang]}`);
    });

  test('the link is right before any tap too (a long press, a copied link)', async ({ page }) => {
    await openStand(page, 5, { idx: 2 });
    const phrase = await phraseOnTop(page, 'ru');
    expect(tgMessage((await tg(page).getAttribute('href'))!).url).toBe(`${phrase}\n\n${SITE.ru}`);
  });

  test('«Ещё» hands the share sheet the same message', async ({ page }) => {
    await fakeShareSheet(page);
    await openStand(page, 5, { idx: 2 });
    const phrase = await phraseOnTop(page, 'ru');
    await more(page).click();
    await expect.poll(() => sharedSoFar(page)).toEqual([expect.objectContaining({ text: `${phrase}\n\n${SITE.ru}` })]);
  });

  test('without a share sheet «Ещё» stays «Ещё» and copies the address, no «Ссылка» on the page (ff880bf)', async ({ page, clipboard }) => {
    void clipboard;
    await noShareSheet(page);
    await openStand(page, 5, { idx: 2 });
    await expect(more(page)).toHaveText(SHARE_LABELS.ru.more);
    await more(page).click();
    await expect(more(page)).toHaveText(SHARE_LABELS.ru.copied);
    expect(await copiedSoFar(page)).toEqual([SITE.ru]);
    await expect(page.getByRole('button', { name: /^(Ссылка|Link)$/ }), 'no «Ссылка» label left (ff880bf)').toHaveCount(0);
  });

  test('«Инстаграм»: the page on top as a 1080×1920 PNG, by the share sheet on a phone, saved plus instagram.com on a computer', async ({ page }) => {
    await fakeShareSheet(page);
    await openStand(page, 5, { idx: 2 });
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

  test('the story picture follows the page on top', async ({ page }) => {
    await noShareSheet(page);
    const slovo = await openStand(page, 5, { idx: 2 });
    const grab = await storyGrabber(page, ig(page));
    const a = await grab();
    expect((await grab()).equals(a), 'the same sheet makes the same picture').toBe(true);
    await slovo.tearByKey();
    expect((await grab()).equals(a), 'the next sheet makes another picture').toBe(false);
  });

  for (const w of [320, 360])
    test(`at ${w} px the row fits: labels whole, nothing sticks out`, async ({ page }) => {
      await page.setViewportSize({ width: w, height: 700 });
      await openStand(page, 5, { idx: 2 });
      for (const b of (await isCoarse(page)) ? [tg(page), ig(page), more(page)] : [tg(page), more(page)]) {
        expect(await b.evaluate((e) => e.scrollWidth <= e.clientWidth + 1), 'a label fits').toBe(true);
        const r = (await b.boundingBox())!;
        expect(r.x).toBeGreaterThanOrEqual(0);
        expect(r.x + r.width).toBeLessThanOrEqual(w);
      }
      expect(await horizontalOverflow(page)).toEqual([]);
    });
});
