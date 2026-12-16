import { test, expect } from '../../src/fixtures/test';
import type { Page } from '@playwright/test';
import { horizontalOverflow } from '../../src/utils/layout';
import { copiedSoFar, expectThreeButtons, fakeShareSheet, instagramOnComputer, isCoarse, noShareSheet, pictureOf, SHARE_LABELS, sharedSoFar, storyGrabber, telegramOnClick } from '../../src/utils/share';
import { addDays, day, habit, noonOf, openAt, startHabit, type Design, type Mark } from './helpers';

/**
 * «Поделиться» in «Одна привычка» (site 1f6a2fa, replaces the single Telegram chip of ffd9fbe; Dasha, 10 Dec 2026,
 * 21:01): a row of its own at the bottom of the footer with «Телеграм», «Инстаграм», «Ещё». The story picture is
 * what has grown by that day, without the habit's name (before a habit: the calendar's name and line),
 * okoshki-odna-privychka.png, 1080×1920. Nothing the visitor wrote goes out.
 */
const LINE = {
  ru: '«Одна привычка» — 25 дней на одну привычку: каждое утро послание и маленькое задание, чтобы привычка точно случилась.',
  en: 'One Habit: 25 days, one habit. Every morning, a message and a small task so the habit actually happens.',
};
const SITE = { ru: 'https://okoshki.space/odna-privychka/', en: 'https://okoshki.space/odna-privychka/?lang=en' };
const FILE = 'okoshki-odna-privychka.png';
const row = (page: Page) => page.locator('footer .shrow');
const START = day(1, 3);
const MARKS: Mark[] = ['d', 'd', 'm', 'x', 'd', 'd', 'd', 'm', 'd'];
/** A habit with nine check-ins, window 10 open today; the name and minimum are «secrets» that must not leave. */
const secretState = (o: { design?: Design; name?: string } = {}) => {
  const h = habit(MARKS, { start: START, design: o.design, name: o.name ?? 'секретная привычка', mini: 'тайный минимум' });
  h.w[1].a = 'мой ответ';
  return { h, later: [{ id: 'l1', t: 'личное на потом' }] };
};
const today = noonOf(addDays(START, MARKS.length));
const SECRETS = ['секретн', 'тайный', 'личное', 'мой ответ'];

test.describe('Одна привычка · «Поделиться» @e2e @privacy', () => {
  test.use({ reducedMotion: 'reduce' });

  for (const lang of ['ru', 'en'] as const)
    test(`${lang.toUpperCase()}: a row of its own at the bottom, three buttons, the calendar’s line for Telegram and nothing of the visitor`, async ({ page }) => {
      await fakeShareSheet(page);
      await openAt(page, today, { lang, state: secretState() });
      await expect(row(page)).toHaveCount(1);
      await expectThreeButtons(row(page), lang, { line: LINE[lang], site: SITE[lang] });
      expect(await row(page).evaluate((r) => r === r.parentElement!.lastElementChild), 'the last thing in the footer').toBe(true);
      const chips = page.locator('footer button.chip[data-act=how]');
      expect((await row(page).boundingBox())!.y, 'below the footer’s own buttons and the privacy line').toBeGreaterThan((await chips.boundingBox())!.y + 10);
      const msg = await telegramOnClick(page, row(page).locator('[data-sh=tg]'));
      expect(msg.url).toBe(`${LINE[lang]}\n\n${SITE[lang]}`);
      for (const s of SECRETS) expect(msg.url, 'nothing the visitor wrote').not.toContain(s);
    });

  test('on the start screen the row is there too', async ({ page }) => {
    await openAt(page, noonOf(day(1, 5)));
    await expectThreeButtons(row(page), 'ru', { line: LINE.ru, site: SITE.ru, moreLabel: 'more' }); // «Ещё» also without a share sheet (ff880bf)
  });

  test('«Ещё» hands the share sheet the same message, nothing more', async ({ page }) => {
    await fakeShareSheet(page);
    await openAt(page, today, { state: secretState() });
    await row(page).locator('[data-sh=more]').click();
    await expect.poll(() => sharedSoFar(page)).toHaveLength(1);
    const [s] = await sharedSoFar(page);
    expect(s.text).toBe(`${LINE.ru}\n\n${SITE.ru}`);
    expect(s.files).toBeUndefined();
  });

  test('without a share sheet «Ещё» stays «Ещё» and copies the address, no «Ссылка» on the page (ff880bf)', async ({ page, clipboard }) => {
    void clipboard;
    await noShareSheet(page);
    await openAt(page, today, { state: secretState() });
    const more = row(page).locator('[data-sh=more]');
    await expect(more).toHaveText(SHARE_LABELS.ru.more);
    await more.click();
    await expect(more).toHaveText(SHARE_LABELS.ru.copied);
    expect(await copiedSoFar(page)).toEqual([SITE.ru]);
    await expect(page.getByRole('button', { name: /^(Ссылка|Link)$/ }), 'no «Ссылка» label left (ff880bf)').toHaveCount(0);
  });

  test('«Инстаграм»: 1080×1920, by the share sheet on a phone, saved plus instagram.com on a computer', async ({ page }) => {
    await fakeShareSheet(page);
    await openAt(page, today, { state: secretState() });
    const ig = row(page).locator('[data-sh=ig]');
    if (await isCoarse(page)) {
      await ig.click();
      await expect.poll(() => sharedSoFar(page), { timeout: 15_000 }).toHaveLength(1);
      expect((await sharedSoFar(page))[0].files).toEqual([{ name: FILE, type: 'image/png', width: 1080, height: 1920 }]);
    } else {
      const { picture, tab, labels } = await instagramOnComputer(page, ig);
      expect([picture.name, picture.type, picture.width, picture.height]).toEqual([FILE, 'image/png', 1080, 1920]);
      expect(tab).toMatch(/^https:\/\/www\.instagram\.com\/?$/);
      expect(labels, 'the button said the picture was saved').toContain(SHARE_LABELS.ru.saved);
    }
  });

  for (const design of ['crystal', 'camellia', 'pet'] as const)
    test(`${design}: the picture is made (1080×1920), never «Не получилось»`, async ({ page }) => {
      await noShareSheet(page);
      await openAt(page, today, { state: secretState({ design }) });
      const ig = row(page).locator('[data-sh=ig]');
      const coarse = await isCoarse(page);
      const [d] = await Promise.all([page.waitForEvent('download'), coarse ? ig.click() : instagramOnComputer(page, ig)]);
      const p = await pictureOf(d);
      expect([p.name, p.width, p.height]).toEqual([FILE, 1080, 1920]);
      await expect(ig).not.toHaveText('Не получилось');
    });

  // 823f8c2: before a habit the story is the calendar's cover (story-ru.jpg / story-en.jpg), one for each language; with a
  // habit, the person's picture as before
  test('before a habit the story is the cover, 1080×1920, its own in RU and in EN; a started habit gives another picture', async ({ page }) => {
    await noShareSheet(page);
    const p = await openAt(page, today);
    const size = (b: Buffer) => [b.readUInt32BE(16), b.readUInt32BE(20)];
    const ru = await (await storyGrabber(page, row(page).locator('[data-sh=ig]')))();
    expect(size(ru)).toEqual([1080, 1920]);
    await page.goto('/test/odna-privychka/?lang=en', { waitUntil: 'load' });
    const grab = await storyGrabber(page, row(page).locator('[data-sh=ig]'));
    const en = await grab();
    expect(size(en)).toEqual([1080, 1920]);
    expect(en.equals(ru), 'the English cover is not the Russian one').toBe(false);
    await startHabit(p, { design: 'crystal' });
    await expect.poll(async () => (await grab()).equals(en), { timeout: 10_000 }).toBe(false);
  });

  test('the habit’s name is not in the picture: another name, the same picture', async ({ page }) => {
    await noShareSheet(page);
    const p = await openAt(page, today, { state: secretState() });
    const grab = await storyGrabber(page, row(page).locator('[data-sh=ig]'));
    const before = await grab();
    await page.locator('footer button.chip[data-act=edit]').click();
    await page.locator('#e1').fill('совсем другое название');
    await page.getByRole('button', { name: 'Сохранить', exact: true }).click();
    await expect.poll(async () => (await p.state())?.h?.name).toBe('совсем другое название');
    expect((await grab()).equals(before), 'the same picture').toBe(true);
  });

  test('the picture grows with the habit: a check-in today makes a new one', async ({ page }) => {
    await noShareSheet(page);
    await openAt(page, today, { state: secretState() });
    const grab = await storyGrabber(page, row(page).locator('[data-sh=ig]'));
    const before = await grab();
    await page.locator('button[data-mark="d"]').click();
    await expect.poll(async () => (await grab()).equals(before), { timeout: 10_000 }).toBe(false);
  });

  test('before a habit the picture is the calendar’s own; once a habit starts, it is the habit’s', async ({ page }) => {
    await noShareSheet(page);
    const p = await openAt(page, noonOf(day(1, 5)));
    const grab = await storyGrabber(page, row(page).locator('[data-sh=ig]'));
    const empty = await grab();
    expect(empty.length).toBeGreaterThan(1000);
    await startHabit(p, { design: 'crystal' });
    expect((await grab()).equals(empty)).toBe(false);
  });

  for (const lang of ['ru', 'en'] as const)
    for (const w of [320, 360])
      test(`${lang.toUpperCase()} at ${w} px: the row fits, labels whole, nothing sticks out`, async ({ page }) => {
        await page.setViewportSize({ width: w, height: 700 });
        await openAt(page, today, { lang, state: secretState() });
        for (const b of await row(page).locator('[data-sh]:visible').all()) { // no Instagram on a computer (619178d)
          expect(await b.evaluate((e) => e.scrollWidth <= e.clientWidth + 1), 'a label fits').toBe(true);
          const r = (await b.boundingBox())!;
          expect(r.x + r.width).toBeLessThanOrEqual(w);
        }
        expect(await horizontalOverflow(page)).toEqual([]);
      });
});
