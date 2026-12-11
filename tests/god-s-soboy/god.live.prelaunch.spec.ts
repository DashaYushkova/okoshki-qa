import { test, expect } from '../../src/fixtures/test';
import { ROUTES } from '../../src/data/routes';
import { GodPage } from '../../src/pages/GodPage';
import { at, daysBetween, plural } from '../../src/utils/dates';
import { captureDownload } from '../../src/utils/files';
import { icsLineProblems, readIcs } from '../../src/utils/ics';
import { axeViolations } from '../../src/utils/a11y';
import { hangingAtWidths, horizontalOverflow, TYPO_WIDTHS } from '../../src/utils/layout';
import { settle } from '../../src/utils/layout';

/**
 * The REAL «Год с собой» before its launch on 1 January 2027.
 * Spoiler-safe by design: the clock stays in 2026, so no question, theme or picture of a later
 * month is ever decoded. Everything after the launch is covered on the placeholder stand.
 */
async function openReal(page: import('@playwright/test').Page, when = at(2026, 12, 15), lang?: 'ru' | 'en') {
  await page.clock.install({ time: when });
  const god = new GodPage(page, ROUTES.god);
  await god.open({ lang });
  return god;
}

test.describe('Год с собой (live) · before launch @e2e @smoke', () => {
  test.use({ reducedMotion: 'reduce' });

  test('opens with the real title, no stand marks and indexable', async ({ page }) => {
    const god = await openReal(page);
    await expect(page).toHaveTitle('Год с собой');
    await expect(god.h1).toHaveText('Год с собой');
    await expect(page.getByText('Тестовый стенд')).toHaveCount(0);
    await expect(page.locator('meta[name="robots"]')).toHaveCount(0);
  });

  for (const [m, d] of [[12, 1], [12, 7], [12, 15], [12, 29], [12, 31]] as const) {
    test(`countdown on 2026-${m}-${d} shows the right number of days`, async ({ page }) => {
      const god = await openReal(page, at(2026, m, d, 12));
      const left = Math.ceil(daysBetween([2026, m, d], [2027, 1, 1]) - 0.5);
      await expect(god.soon).toBeVisible();
      await expect(god.soonText).toHaveText(`Календарь откроется 1 января 2027. До старта ${left} ${plural(left, 'день', 'дня', 'дней')}.`);
    });
  }

  test('the English countdown', async ({ page }) => {
    const god = await openReal(page, at(2026, 12, 30, 12), 'en');
    await expect(god.soonText).toHaveText('The calendar opens on January 1, 2027. 2 days to go.');
  });

  test('every January window is locked', async ({ page }) => {
    const god = await openReal(page);
    await expect(god.doors).toHaveCount(31);
    await expect(god.doors.and(page.locator('.lock'))).toHaveCount(31);
    await expect(god.door('2027-01-01')).toHaveAttribute('aria-label', 'Окно 1 января, пока заперто');
  });

  test('knocking on a window says when the calendar starts', async ({ page }) => {
    const god = await openReal(page);
    await god.door('2027-01-01').click();
    await expect(god.toast).toContainText('Календарь начнётся 1 января 2027.');
    await expect(god.veil).not.toHaveClass(/\bon\b/);
    await expect(god.opened).toHaveText('0');
  });

  test('the theme of January stays hidden until it starts', async ({ page }) => {
    const god = await openReal(page);
    await expect(god.monthTheme).toHaveText('тема откроется 1 января');
    await expect(page.locator('#mIntro')).toBeHidden();
  });

  test('February says it opens on 1 February 2027', async ({ page }) => {
    const god = await openReal(page);
    await god.clickLockedMonth(2);
    await expect(god.toast).toContainText('Февраль откроется 1 февраля 2027.');
  });

  test('nothing is stored before launch, not even a start date', async ({ page }) => {
    await openReal(page);
    const keys = await page.evaluate(() => Object.keys(localStorage));
    expect(keys).toEqual([]);
  });

  test('the book waits for 1 January', async ({ page }) => {
    const god = await openReal(page);
    await expect(god.bookOpen).toBeDisabled();
    await expect(god.bookNote).toHaveText('Ответы начнут собираться сюда с 1 января.');
  });

  test('install and reminder hints are offered before launch', async ({ page }) => {
    const god = await openReal(page);
    await expect(god.soon).toContainText('Его уже можно установить на телефон и добавить ежедневное напоминание');
  });

  test('a reminder downloaded early starts on launch day', async ({ page }) => {
    const god = await openReal(page);
    const { text } = await captureDownload(page, () => god.reminder.click());
    expect(text).toMatch(/^DTSTART:20270101T210000$/m);
    expect(text).toMatch(/^URL:.*\/god-s-soboy\/$/m);
  });

  // in production since 15d8711 (stand 8025185): the reminder's name «…окошко дня» (9934bee) and lines folded per RFC 5545 (Б-50)
  for (const [lang, summary] of [['ru', 'Год с собой: окошко дня'], ['en', 'A Year With Yourself: today’s window']] as const)
    test(`${lang.toUpperCase()}: a calendar app reads the reminder «${summary}», daily from launch day, lines folded (Б-50)`, async ({ page }) => {
      const god = await openReal(page, at(2026, 12, 15), lang);
      const { text } = await captureDownload(page, () => god.reminder.click());
      const ics = readIcs(text, 2);
      expect(ics).toEqual(expect.objectContaining({ version: '2.0', events: 1, floating: true, summary }));
      expect(ics.next).toEqual(['2027-01-01T21:00:00', '2027-01-02T21:00:00']);
      expect(ics.url).toMatch(lang === 'ru' ? /\/god-s-soboy\/$/ : /\/god-s-soboy\/\?lang=en$/);
      expect(icsLineProblems(text)).toEqual([]);
    });

  test('backups from before launch are refused', async ({ page }) => {
    const god = await openReal(page);
    await god.importInput.setInputFiles({ name: 'k.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify({ app: 'god-s-soboy', year: 2026 })) });
    await expect(god.backupMsg).toHaveText('Не получилось прочитать файл. Нужна копия, сохранённая этой страницей.');
  });

  test('«Все календари» leads to the hub', async ({ page }) => {
    const god = await openReal(page);
    await expect(god.home).toHaveAttribute('href', '../');
  });

  test('no serious WCAG violations before launch', async ({ page }, testInfo) => {
    await openReal(page);
    expect(await axeViolations(page, testInfo, { known: 'god' })).toEqual([]);
  });

  test('nothing overflows horizontally', async ({ page }) => {
    await openReal(page);
    expect(await horizontalOverflow(page)).toEqual([]);
  });

  test('visual: the calendar before launch @visual', async ({ page }) => {
    await openReal(page);
    await settle(page);
    await expect(page).toHaveScreenshot('god-live-prelaunch.png');
  });
});

/** Б-23, production since 75e1982 (cache god-v15): the «Письмо» card leads the side column, highlighted. */
test.describe('Год с собой (live) · the «Письмо» card (Б-23) @ui', () => {
  test('it is the first card next to the book, highlighted, with a decorative envelope', async ({ page }) => {
    await openReal(page);
    const ids = await page.locator('aside .card').evaluateAll((cs) => cs.map((c) => c.id || 'card'));
    expect(ids[0]).toBe('lCard');
    await expect(page.locator('#lCard')).toHaveClass(/\bsur\b/);
    await expect(page.locator('#lCard svg.lenv')).toHaveAttribute('aria-hidden', 'true');
    await expect(page.locator('#lCard')).not.toHaveClass(/\bready\b/); // no letter before the last day of a month
  });
});

/**
 * No short word or number left at a line end on the real page (Б-20, Б-21; production since 75e1982, cache god-v15),
 * in the spoiler-free state before the launch: the description, the countdown, the locked windows, the cards.
 */
test.describe('Год с собой (live) · line wrapping before launch (Б-20) @ui', () => {
  test.use({ reducedMotion: 'reduce' });
  for (const lang of ['ru', 'en'] as const)
    test(`${lang.toUpperCase()}: no word hangs at a line end, 320–1920 px`, async ({ page }) => {
      await openReal(page, at(2026, 12, 15), lang);
      expect(await hangingAtWidths(page, 'body', TYPO_WIDTHS, { shortWords: lang === 'ru' })).toEqual([]);
    });
});
