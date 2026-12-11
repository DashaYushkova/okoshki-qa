import { test, expect } from '../../src/fixtures/test';
import { icsLineProblems, readIcs, unfold } from '../../src/utils/ics';
import { captureDownload } from '../../src/utils/files';
import { openStand } from './helpers';

/** The daily reminder is an .ics file for the phone or desktop calendar. Long lines are folded (Б-50), so read them unfolded. */
const field = (ics: string, name: string) => new RegExp(`^${name}[:;](.*?)\r?$`, 'm').exec(unfold(ics))?.[1];

test.describe('Год с собой · daily reminder (.ics) @e2e', () => {
  test('downloads a valid iCalendar file with a daily repeating event', async ({ page }) => {
    const god = await openStand(page, 5);
    const { name, text } = await captureDownload(page, () => god.reminder.click());
    expect(name).toBe('god-s-soboy-napominanie.ics');
    expect(text.startsWith('BEGIN:VCALENDAR\r\n')).toBe(true);
    expect(text.endsWith('END:VCALENDAR\r\n')).toBe(true);
    expect(unfold(text).split('\r\n').filter(Boolean).every((l) => /^[A-Z-]+[:;]/.test(l)), 'every unfolded line is a property').toBe(true);
    for (const k of ['VERSION', 'PRODID', 'UID', 'DTSTAMP', 'DTSTART', 'DURATION', 'RRULE', 'SUMMARY', 'DESCRIPTION', 'URL']) expect(field(text, k), k).toBeTruthy();
    expect(field(text, 'RRULE')).toBe('FREQ=DAILY');
    expect(field(text, 'DURATION')).toBe('PT10M');
    expect(text).toContain('BEGIN:VALARM');
    expect(field(text, 'SUMMARY')).toBe('Год с собой: окошко дня' /* 9934bee */);
    await expect(god.reminderMsg).toHaveText('Файл скачивается. Открой его, и календарь предложит добавить ежедневное напоминание.');
  });

  test('defaults to 21:00 starting today', async ({ page }) => {
    const god = await openStand(page, 5);
    await expect(god.reminderTime).toHaveValue('21:00');
    const { text } = await captureDownload(page, () => god.reminder.click());
    expect(field(text, 'DTSTART')).toBe('20270105T210000');
  });

  for (const time of ['07:30', '00:05', '23:59', '12:00']) {
    test(`uses the chosen time ${time}`, async ({ page }) => {
      const god = await openStand(page, 2);
      await god.reminderTime.fill(time);
      const { text } = await captureDownload(page, () => god.reminder.click());
      expect(field(text, 'DTSTART')).toBe(`20270102T${time.replace(':', '')}00`);
    });
  }

  test('an empty time falls back to 21:00', async ({ page }) => {
    const god = await openStand(page, 2);
    await god.reminderTime.fill('');
    const { text } = await captureDownload(page, () => god.reminder.click());
    expect(field(text, 'DTSTART')).toBe('20270102T210000');
  });

  test('links to the calendar page without leftover query parameters', async ({ page }) => {
    const god = await openStand(page, 2);
    const { text } = await captureDownload(page, () => god.reminder.click());
    const url = field(text, 'URL')!;
    expect(url).toMatch(/\/test\/god-s-soboy\/$/);
    expect(field(text, 'DESCRIPTION')).toBe(`Сегодняшнее окно ждёт: ${url}`);
  });

  test('the English reminder is in English and opens the English page', async ({ page }) => {
    const god = await openStand(page, 2, { lang: 'en' });
    const { text } = await captureDownload(page, () => god.reminder.click());
    expect(field(text, 'SUMMARY')).toBe('A Year With Yourself: today’s window');
    expect(field(text, 'URL')).toMatch(/\/test\/god-s-soboy\/\?lang=en$/);
  });

  test('every UID is unique', async ({ page }) => {
    const god = await openStand(page, 2);
    const a = await captureDownload(page, () => god.reminder.click());
    await page.clock.runFor(10);
    const b = await captureDownload(page, () => god.reminder.click());
    expect(field(a.text, 'UID')).not.toBe(field(b.text, 'UID'));
    expect(field(a.text, 'UID')).toMatch(/@okoshki\.space$/);
  });
});

/** Read the way a calendar app reads it (ical.js), Dasha 10 Dec 2026: do reminders really get into the calendar? */
test.describe('Год с собой · the reminder as a calendar app reads it @e2e', () => {
  test('one event every day at the chosen time, local time, with an alert at that minute', async ({ page }) => {
    const god = await openStand(page, 5);
    const { text } = await captureDownload(page, () => god.reminder.click());
    const ics = readIcs(text, 3);
    expect(ics).toEqual(expect.objectContaining({ version: '2.0', events: 1, dtstampUtc: true, floating: true, summary: 'Год с собой: окошко дня' /* 9934bee */ }));
    expect(ics.prodid).toBeTruthy();
    expect(ics.uid).toMatch(/@okoshki\.space$/);
    expect(ics.url).toMatch(/\/god-s-soboy\/$/);
    expect(ics.next).toEqual(['2027-01-05T21:00:00', '2027-01-06T21:00:00', '2027-01-07T21:00:00']);
    expect(ics.alarm).toEqual({ action: 'DISPLAY', trigger: 'PT0S', description: 'Год с собой' });
    // Б-50 (fixed on the stand in 030179d): lines folded at 75 octets, CRLF at the end
    expect(icsLineProblems(text)).toEqual([]);
  });
});

/**
 * The reminder's time field (site 3b4a03a, Dasha 11 Dec 2026: «криво время», «08:00 AM» below the middle on an iPhone):
 * a fixed 44 px height with no vertical padding and a 41 px line, so Safari centres the time too. The geometry is
 * checked on every project: the one text line fills the field between its borders.
 */
test.describe('Год с собой · the reminder time sits in the middle of its field (3b4a03a) @ui', () => {
  test('44 px high, no vertical padding, a 41 px line; the time centred vertically', async ({ page }) => {
    await openStand(page, 5);
    const f = page.locator('#rTime');
    await expect(f).toHaveCSS('height', '44px');
    await expect(f).toHaveCSS('padding-top', '0px');
    await expect(f).toHaveCSS('padding-bottom', '0px');
    await expect(f).toHaveCSS('line-height', '41px');
    // the one text line fills the field between its borders, so the time cannot sit lower than the middle
    const spare = await f.evaluate((e) => {
      const r = e.getBoundingClientRect(), c = getComputedStyle(e);
      return r.height - parseFloat(c.borderTopWidth) - parseFloat(c.borderBottomWidth) - parseFloat(c.lineHeight);
    });
    expect(spare, 'px left over around the line').toBeGreaterThanOrEqual(0);
    expect(spare, 'px left over around the line').toBeLessThanOrEqual(2);
  });
});
