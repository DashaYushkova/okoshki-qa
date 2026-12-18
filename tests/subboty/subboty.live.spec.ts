import { test, expect, expectKnownBug } from '../../src/fixtures/test';
import { withoutKnownHanging } from '../../src/data/known-issues';
import { ROUTES } from '../../src/data/routes';
import { SubbotyPage } from '../../src/pages/SubbotyPage';
import { axeViolations } from '../../src/utils/a11y';
import { at } from '../../src/utils/dates';
import { captureDownload } from '../../src/utils/files';
import { icsLineProblems, readIcs } from '../../src/utils/ics';
import { hangingAtWidths, horizontalOverflow, settle, TYPO_WIDTHS, unGluedDashes } from '../../src/utils/layout';
import { releasedAfter16Dec } from '../../src/utils/release';
import { cancelTakeOff } from './helpers';

/**
 * The REAL «Офлайн-субботы». Spoiler-safe: the weekly surprise is decoded only when its Saturday
 * opens and only shown after the envelope, so these tests stop before the logbook.
 */
async function openReal(page: import('@playwright/test').Page, when: Date, lang?: 'ru' | 'en', o: { guide?: boolean } = {}) {
  await page.clock.install({ time: when });
  const s = new SubbotyPage(page, ROUTES.subboty);
  await s.open({ lang });
  if (!o.guide) await s.closeGuide();
  return s;
}

test.describe('Офлайн-субботы (live) @e2e @smoke', () => {
  test.use({ reducedMotion: 'reduce' });

  test('opens on the cover with no stand panel', async ({ page }) => {
    const s = await openReal(page, at(2026, 12, 20));
    await expect(page).toHaveTitle('Офлайн-субботы');
    await expect(s.app.getByRole('heading', { level: 2 })).toHaveText('52 рейса без сети');
    await expect(page.locator('.sbx')).toHaveCount(0);
    await expect(s.home).toHaveAttribute('href', '../');
  });

  // Until the release after 17 Dec 2026 the first flight opens a day early, at midnight on Friday 1 January; from it on
  // (Б-65, stand 3276734) on Saturday 2 January, like every flight, and the counter counts to 2 January.
  for (const [d, days] of [[20, 12], [26, 6], [31, 1]] as const) {
    test(`on ${d} December the pass counts the days to boarding (1 January before Б-65, 2 January after)`, async ({ page }) => {
      const b65 = await releasedAfter16Dec('subboty');
      const s = await openReal(page, at(2026, 12, d, 12));
      await s.start();
      await expect(s.app).toContainText(new RegExp(String.raw`Следующий\s+рейс\s+через\s+${b65 ? days + 1 : days}\s+(день|дня|дней)`));
    });
  }

  test('boarding opens at midnight: Friday 1 January before Б-65, Saturday 2 January after', async ({ page }) => {
    const b65 = await releasedAfter16Dec('subboty');
    const before = await openReal(page, b65 ? at(2027, 1, 1, 23, 50) : at(2026, 12, 31, 23, 50));
    await before.start();
    await expect(before.button('Взлёт')).toHaveCount(0);
    await page.clock.setSystemTime(b65 ? at(2027, 1, 2, 0, 5) : at(2027, 1, 1, 0, 5));
    await before.reload();
    if (!b65) await expect(before.app).toContainText('Посадка на первый рейс уже открыта');
    await expect(before.button('Взлёт')).toBeVisible();
  });

  test('the opening time is not written anywhere before boarding', async ({ page }) => {
    const s = await openReal(page, at(2026, 12, 20, 12));
    await expect(s.app).not.toContainText(/\b(0?4|00):00\b/);
    await s.start();
    await expect(s.app).toContainText('Посадка на первый рейс');
    await expect(s.app).not.toContainText(/\b(0?4|00):00\b/);
  });

  test('the guide «Как это работает» opens by itself on the first visit', async ({ page }) => {
    const s = await openReal(page, at(2026, 12, 20), undefined, { guide: true });
    await expect(s.guideDialog).toBeVisible();
    await expect(s.guideStep).toHaveText('Взлёт');
    await s.guideClose.click();
    await expect(s.guide).toHaveCount(0);
    await s.reload();
    await expect(s.guide).toHaveCount(0);
  });

  test('a real take-off and landing on the first Saturday', async ({ page }) => {
    const s = await openReal(page, at(2027, 1, 2, 9, 15));
    await s.start();
    await s.button('Взлёт').click();
    await expect(s.passTime('Взлёт: 09:15')).toBeVisible();
    await page.clock.fastForward('06:00:00');
    await s.reload();
    await s.button('Посадка').click();
    await expect(s.passTime('Посадка: 15:15')).toBeVisible();
    await expect(s.passValue('Без сети')).toHaveText('6 ч 00');
  });

  // site 0ffbbb3, production fd004b0 (9 Dec 2026): the count starts with the first flight that really took off.
  // Spoiler-safe: only the Board and its counters; no landing, no logbook, no flight card of an opened Saturday.
  test('a first Saturday skipped before any take-off shows «—» and nothing is counted', async ({ page }) => {
    const s = await openReal(page, at(2027, 1, 2, 10));
    await s.start();
    await page.clock.fastForward('42:00:00'); // Monday 4 January, 04:00
    await s.reload();
    await s.tab('Табло').click();
    await expect(s.app.getByRole('button', { name: /^02\.01\s*Рейс 01\s*—/ })).toBeVisible();
    await expect(s.app.locator('.figs')).toContainText('0 из 0');
    await expect(s.app.locator('.figs')).toContainText('Рейсов, отменено 0');
  });

  // audit item 3 (0ffbbb3, production fd004b0): «Отменить взлёт» takes the start back; no landing, no logbook here
  test('«Отменить взлёт» on the first Saturday leaves «—» and nothing counted', async ({ page }) => {
    const s = await openReal(page, at(2027, 1, 2, 10));
    await s.start();
    await s.button('Взлёт').click();
    if (await releasedAfter16Dec('subboty')) await cancelTakeOff(s); // the second tap confirms (stand 5fc6db4)
    else await s.button('Отменить взлёт').click();
    await expect(s.passTime('Взлёт: —')).toBeVisible();
    await page.clock.fastForward('42:00:00'); // Monday 4 January, 04:00
    await s.reload();
    await s.tab('Табло').click();
    await expect(s.app.getByRole('button', { name: /^02\.01\s*Рейс 01\s*—/ })).toBeVisible();
    await expect(s.app.locator('.figs')).toContainText('0 из 0');
    await expect(s.app.locator('.figs')).toContainText('Рейсов, отменено 0');
  });

  test('from the first take-off on, a skipped Saturday is cancelled and counted; the one before stays «—»', async ({ page }) => {
    const s = await openReal(page, at(2027, 1, 9, 10)); // flight 01 (2 January) is already past
    await s.start();
    await s.button('Взлёт').click(); // flight 02 takes off and never lands: cancelled, and the count starts here
    await page.clock.fastForward((7 * 24 + 45) * 3600e3); // Monday 18 January, 07:00: flight 03 skipped too
    await s.reload();
    await s.tab('Табло').click();
    await expect(s.app.getByRole('button', { name: /^02\.01\s*Рейс 01\s*—/ })).toBeVisible();
    await expect(s.app.getByRole('button', { name: /09\.01 Рейс 02 ОТМЕНЁН/i })).toBeVisible();
    await expect(s.app.getByRole('button', { name: /16\.01 Рейс 03 ОТМЕНЁН/i })).toBeVisible();
    await expect(s.app.locator('.figs')).toContainText('0 из 2');
    await expect(s.app.locator('.figs')).toContainText('Рейсов, отменено 2');
  });

  test('English cover', async ({ page }) => {
    const s = await openReal(page, at(2026, 12, 20), 'en');
    await expect(s.app.getByRole('heading', { level: 2 })).toHaveText('52 offline flights');
    await expect(s.home).toHaveAttribute('href', '../?lang=en');
  });

  // in production since 15d8711 (stand 8025185): the reminder's new name (9934bee) and lines folded per RFC 5545 (Б-50)
  for (const [lang, board, button, summary] of [
    ['ru', 'Табло', 'Скачать напоминание', 'Офлайн-суббота: как прошёл день?'],
    ['en', 'Board', 'Download the reminder', 'Offline Saturday: how did the day go?'],
  ] as const)
    test(`${lang.toUpperCase()}: a reminder taken before boarding is «${summary}» on each of the 52 Saturdays of 2027, lines folded (Б-50)`, async ({ page }) => {
      const s = await openReal(page, at(2026, 12, 20, 12), lang);
      await s.start();
      await s.tab(new RegExp(`^${board}$`)).click();
      const { name, text } = await captureDownload(page, () => s.button(button).click());
      expect(name).toBe('subboty.ics');
      const ics = readIcs(text, 60);
      expect(ics).toEqual(expect.objectContaining({ version: '2.0', events: 1, floating: true, summary }));
      expect(ics.next).toHaveLength(52);
      expect([ics.next[0], ics.next.at(-1)]).toEqual(['2027-01-02T20:00:00', '2027-12-25T20:00:00']);
      expect(icsLineProblems(text)).toEqual([]);
    });

  test('cover: no serious WCAG violations and no overflow', async ({ page }, testInfo) => {
    await openReal(page, at(2026, 12, 20));
    expect(await axeViolations(page, testInfo, { known: 'subboty' })).toEqual([]);
    expect(await horizontalOverflow(page)).toEqual([]);
  });

  test('visual: the real cover @visual', async ({ page }) => {
    await openReal(page, at(2026, 12, 20));
    await settle(page);
    await expect(page).toHaveScreenshot('subboty-live-cover.png', { fullPage: true });
  });

  test.describe('far from Tbilisi', () => {
    test.use({ timezoneId: 'America/New_York' });
    // Since the release after 16 Dec (Б-65) the first flight opens on Saturday 2 January, not on 1 January, and the
    // take-off time is a time field (stand 825cb89), not a button: both follow what production has released.
    test('boarding follows the visitor’s own midnight (New York)', async ({ page }) => {
      const b65 = await releasedAfter16Dec('subboty');
      // the first flight day, 00:05 in New York = 09:05 in Tbilisi
      const s = await openReal(page, new Date(b65 ? '2027-01-02T05:05:00Z' : '2027-01-01T05:05:00Z'));
      await s.start();
      await expect(b65 ? s.passTime('Взлёт') : s.button('Взлёт')).toBeVisible();
    });
    test('…and not before it', async ({ page }) => {
      const b65 = await releasedAfter16Dec('subboty');
      // the evening before, 23:50 in New York = already the first flight day in Tbilisi
      const s = await openReal(page, new Date(b65 ? '2027-01-02T04:50:00Z' : '2027-01-01T04:50:00Z'));
      await s.start();
      await expect(s.passTime('Взлёт')).toHaveCount(0);
    });
  });
});

/**
 * No short word or number left at a line end on the real page (Б-20, Б-21; production since 75e1982), before the
 * first flight: the cover with its pass, and the guide «Как это работает». No weekly surprise is decoded there.
 */
test.describe('Офлайн-субботы (live) · line wrapping before the first flight (Б-20) @ui', () => {
  test.use({ reducedMotion: 'reduce' });
  for (const lang of ['ru', 'en'] as const) {
    test(`${lang.toUpperCase()}: the cover, no word hangs at a line end, 320–1920 px`, async ({ page }) => {
      await openReal(page, at(2026, 12, 20), lang);
      expect(withoutKnownHanging('subboty', await hangingAtWidths(page, 'body', TYPO_WIDTHS, { shortWords: lang === 'ru' }))).toEqual([]);
    });

    test(`${lang.toUpperCase()}: the guide, no word hangs at a line end, 320–1920 px`, async ({ page }) => {
      await openReal(page, at(2026, 12, 20), lang, { guide: true });
      const guide = page.getByRole('dialog');
      await expect(guide).toBeVisible();
      expect(withoutKnownHanging('subboty', await hangingAtWidths(page, '[role="dialog"]', TYPO_WIDTHS, { shortWords: lang === 'ru' }))).toEqual([]);
    });
  }

  // Б-58 (13 Dec 2026): on the cover a dash goes to the start of a line at 430 px. A markup check (a count only,
  // no text), the same on every machine: each spaced dash of the cover and the guide is glued to the word before it.
  test('RU: a dash never starts a line on the cover and in the guide (Б-58)', async ({ page }) => {
    await openReal(page, at(2026, 12, 20), 'ru', { guide: true });
    await expect(page.getByRole('dialog')).toBeVisible();
    const n = await unGluedDashes(page.locator('body'));
    await expectKnownBug('Б-58', () => expect(n, 'spaced dashes after a breakable space').toBe(0));
  });
});

/**
 * The board on the real site (site 915fb0e, dfe4269; audit item 6, 13 Dec 2026): until now only the stand checked it.
 * Weekdays only, so no Saturday is open and no envelope or logbook is ever shown: the board, its rows and its clock.
 */
test.describe('Офлайн-субботы (live) · the board around the current flight @e2e', () => {
  test.use({ reducedMotion: 'reduce' });
  const flightNo = (n: number) => `Рейс ${String(n).padStart(2, '0')}`;
  const range = (a: number, b: number) => Array.from({ length: b - a + 1 }, (_, i) => flightNo(a + i));
  const shown = (s: SubbotyPage) => s.app.locator('.br > span:nth-child(2)').allTextContents();

  for (const [when, date, cur, first, last] of [
    ['Wednesday 6 January', at(2027, 1, 6, 12), 2, 1, 6],
    ['Monday 27 September, between flights 39 and 40', at(2027, 9, 27, 12), 40, 35, 44],
    ['Friday 31 December, after the last flight', at(2027, 12, 31, 12), 52, 47, 52],
  ] as const)
    test(`folded on ${when}: flights ${first}–${last}, ${cur} highlighted`, async ({ page }) => {
      const s = await openReal(page, date);
      await s.start();
      await s.tab('Табло').click();
      expect(await shown(s)).toEqual(range(first, last));
      await expect(s.app.locator('.br.cur')).toHaveCount(1);
      await expect(s.app.locator('.br.cur > span:nth-child(2)')).toHaveText(flightNo(cur));
    });

  test('«Все 52 рейса» unfolds with the current flight near the middle of the screen; «Свернуть» brings the board back', async ({ page }) => {
    const s = await openReal(page, at(2027, 9, 27, 12)); // flight 40 is next
    await s.start();
    await s.tab('Табло').click();
    await s.button('Все 52 рейса').click();
    await expect(s.app.locator('.br')).toHaveCount(52);
    const vh = page.viewportSize()!.height;
    await expect.poll(async () => {
      const r = (await s.app.locator('.br.cur').boundingBox())!;
      return r.y >= 0 && r.y + r.height <= vh && Math.abs(r.y + r.height / 2 - vh / 2) <= vh * 0.25;
    }, { message: 'flight 40 is on screen, near the middle' }).toBe(true);
    await s.button('Свернуть').click();
    await expect(s.app.locator('.br')).toHaveCount(10);
  });

  for (const [lang, word, tab] of [['ru', 'Сейчас', 'Табло'], ['en', 'Now', 'Board']] as const)
    test(`${lang.toUpperCase()}: the board’s clock says «${word} HH:MM», the visitor’s own time`, async ({ page }) => {
      const s = await openReal(page, at(2027, 1, 6, 14, 5), lang);
      await s.start();
      await s.tab(tab).click();
      await expect(s.app.locator('.board > .row > span').nth(1)).toHaveText(`${word} 14:05`);
    });
});
