import { expect, type Page } from '@playwright/test';
import { ROUTES } from '../../src/data/routes';
import type { Lang } from '../../src/pages/BasePage';
import { SubbotyPage } from '../../src/pages/SubbotyPage';
import { breakStorage, seedStorage } from '../../src/utils/storage';

/**
 * The «Офлайн-субботы» stand has its own clock: it starts on 31 December 2026, 20:00 and moves only
 * with its panel (+3 h, +1 day, Saturday →). Tests jump straight to a moment by seeding that offset.
 */
const STAND_START = Date.UTC(2026, 11, 31, 20 - 4); // 20:00 in Tbilisi (UTC+4)
export const standHours = (m: number, d: number, h: number) => Math.round((Date.UTC(m === 12 ? 2026 : 2027, m - 1, d, h - 4) - STAND_START) / 36e5);

/** Moments used across the suite (Tbilisi time). */
export const T = {
  newYearsEve: standHours(12, 31, 20), // before boarding
  earlyBoarding: standHours(1, 1, 10), // Friday 1 January: the first flight is still closed (Б-65, 17 Dec 2026; it opened a day early before)
  firstSaturday: standHours(1, 2, 10),
  firstSunday: standHours(1, 3, 12),
  afterFirstClosed: standHours(1, 4, 5), // Monday after 4:00
  secondSaturday: standHours(1, 9, 10),
};

/**
 * Open the stand at a moment. The «Как это работает» guide opens by itself on a first visit and covers
 * the page, so it is closed here unless a test is about the guide ({ guide: true }).
 */
export async function openStand(page: Page, hours: number, o: { lang?: Lang; state?: unknown; guide?: boolean; storage?: 'blocked' | 'full' } = {}) {
  const seed: Record<string, unknown> = { 'subboty-stand-off': String(hours) };
  if (o.state) seed['subboty-2027'] = o.state;
  await seedStorage(page, seed, { stand: true });
  if (o.storage) await breakStorage(page, o.storage);
  const s = new SubbotyPage(page, ROUTES.standSubboty);
  await s.open({ lang: o.lang });
  if (!o.guide) await s.closeGuide();
  return s;
}

/** Started calendar on a given moment, ready on the Flight tab. */
export async function openStarted(page: Page, hours: number, o: { lang?: Lang; storage?: 'blocked' | 'full' } = {}) {
  const s = await openStand(page, hours, o);
  await s.start();
  return s;
}

/** Take off, land three hours later and raise the shade, leaving the first logbook question on screen. */
export async function flyAndLand(s: SubbotyPage) {
  await s.button(/^(Взлёт|Take-off)$/).click();
  await s.addHours(3);
  await s.button(/^(Посадка|Landing)$/).click();
  await s.button(/Поднять шторку|Raise the shade/).click();
  await s.page.locator('#ta, .rate').first().waitFor();
}

/** A ready-made state with N landed flights, used for board and statistics tests. */
export function landedFlights(n: number, o: { rate?: number; pulls?: string[] } = {}) {
  const e: Record<number, unknown> = {};
  for (let i = 0; i < n; i++) e[i] = { a: { moment: `момент ${i + 1}` }, pull: o.pulls ?? [], rate: o.rate ?? 4, done: true, t1: 600 + 1440 * (i === 0 ? 1 : 0), t2: 960 + 1440 * (i === 0 ? 1 : 0) };
  return { started: true, first: 0, e, list: [], tab: 'sat', step: -1, view: null, ui: {} };
}

/**
 * «Отменить взлёт» and «Ещё в полёте? Вернуться в полёт» ask first since stand 5fc6db4 (Dasha, 16 Dec 2026, 22:02): the
 * first tap turns the link into «Точно …?», the second one acts.
 */
export async function cancelTakeOff(s: SubbotyPage) {
  const b = s.app.locator('button[data-act=untakeoff]');
  await b.click();
  await expect(b).toHaveText(/^(Точно\sотменить\sвзлёт\?|Really\scancel\stake-off\?)$/);
  await b.click();
}
export async function backToFlight(s: SubbotyPage) {
  const b = s.app.locator('button[data-act=unland]');
  await b.click();
  await expect(b).toHaveText(/^(Точно\sвернуться\sв\sполёт\?|Really\sgo\sback\sto\sthe\sflight\?)$/);
  await b.click();
}
