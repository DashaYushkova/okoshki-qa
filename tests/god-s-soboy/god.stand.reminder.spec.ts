import { test, expect } from '../../src/fixtures/test';
import { captureDownload } from '../../src/utils/files';
import { openStand } from './helpers';

/** The daily reminder is an .ics file for the phone or desktop calendar. */
const field = (ics: string, name: string) => new RegExp(`^${name}[:;](.*)$`, 'm').exec(ics)?.[1];

test.describe('Год с собой · daily reminder (.ics) @e2e', () => {
  test('downloads a valid iCalendar file with a daily repeating event', async ({ page }) => {
    const god = await openStand(page, 5);
    const { name, text } = await captureDownload(page, () => god.reminder.click());
    expect(name).toBe('god-s-soboy-napominanie.ics');
    expect(text.startsWith('BEGIN:VCALENDAR\r\n')).toBe(true);
    expect(text.endsWith('END:VCALENDAR\r\n')).toBe(true);
    expect(text.split('\r\n').filter(Boolean).every((l) => /^[A-Z-]+[:;]/.test(l)), 'every line is a property').toBe(true);
    for (const k of ['VERSION', 'PRODID', 'UID', 'DTSTAMP', 'DTSTART', 'DURATION', 'RRULE', 'SUMMARY', 'DESCRIPTION', 'URL']) expect(field(text, k), k).toBeTruthy();
    expect(field(text, 'RRULE')).toBe('FREQ=DAILY');
    expect(field(text, 'DURATION')).toBe('PT10M');
    expect(text).toContain('BEGIN:VALARM');
    expect(field(text, 'SUMMARY')).toBe('Год с собой: окно дня');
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
