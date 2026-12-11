/**
 * Time travel helpers.
 *
 * Every calendar decides what is open from the device clock, so tests freeze the clock with
 * `page.clock.install()` before the page loads. All dates are written in the time zone the
 * browser runs in (Asia/Tbilisi, UTC+4, no daylight saving) unless a test overrides it.
 */
export const TZ = 'Asia/Tbilisi';
const TZ_OFFSET = '+04:00';

const pad = (n: number) => String(n).padStart(2, '0');

/** A moment in Tbilisi time. Months are 1-based: at(2027, 1, 5) is 5 January 2027. */
export function at(y: number, m: number, d: number, h = 12, min = 0, offset = TZ_OFFSET): Date {
  return new Date(`${y}-${pad(m)}-${pad(d)}T${pad(h)}:${pad(min)}:00${offset}`);
}

/**
 * Test stands of «Год с собой» and «Слово дня» shift time: on 7 December 2026 they believe it is
 * 1 January 2027, on the 8th the 2nd, and so on, and they stop at the end of January.
 */
export const STAND_SHIFT_DAYS = 25;
export const STAND_LAST_DAY = 31;

/** Real moment at which a time-shifted stand shows the given January 2027 day. */
export function standDay(day: number, h = 12, min = 0): Date {
  const shown = at(2027, 1, day, h, min);
  return new Date(shown.getTime() - STAND_SHIFT_DAYS * 864e5);
}

/** Russian plural forms: plural(5, 'окно', 'окна', 'окон') → 'окон'. Mirrors the site's own rule. */
export function plural(n: number, one: string, few: string, many: string): string {
  const t = n % 10, h = n % 100;
  return t === 1 && h !== 11 ? one : t >= 2 && t <= 4 && (h < 12 || h > 14) ? few : many;
}

export const RU_MONTHS_GEN = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];
export const RU_MONTHS = ['Январь', 'Февраль', 'Март', 'Апрель', 'Май', 'Июнь', 'Июль', 'Август', 'Сентябрь', 'Октябрь', 'Ноябрь', 'Декабрь'];
export const EN_MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

/** Day of week, Monday = 0 … Sunday = 6, for a calendar date (independent of time zone). */
export function mondayIndex(y: number, m: number, d: number): number {
  return (new Date(Date.UTC(y, m - 1, d)).getUTCDay() + 6) % 7;
}

/** Whole days between two calendar dates. */
export function daysBetween(a: [number, number, number], b: [number, number, number]): number {
  return Math.round((Date.UTC(b[0], b[1] - 1, b[2]) - Date.UTC(a[0], a[1] - 1, a[2])) / 864e5);
}

/**
 * Stops the page's clock a little after the time it was installed at. A message that hides itself after a few
 * seconds (the toast of «Год с собой», «Фраза скопирована» of «Слово дня») then stays for a screenshot: on a slow
 * phone the shot (and a baseline taken that way) caught the screen without it. Call it once the page is ready and
 * before the message is shown; afterwards nothing waits for a frame (requestAnimationFrame stops with the clock).
 * The time comes from the test, not from the page: a stand moves the page's own Date to its stand day.
 */
export async function holdClock(page: import('@playwright/test').Page, installedAt: Date, aheadMs = 120_000) {
  await page.clock.pauseAt(installedAt.getTime() + aheadMs);
}
