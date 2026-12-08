import type { Page } from '@playwright/test';
import { ROUTES } from '../../src/data/routes';
import { GodPage } from '../../src/pages/GodPage';
import type { Lang } from '../../src/pages/BasePage';
import { standDay } from '../../src/utils/dates';
import { breakStorage, seedStorage } from '../../src/utils/storage';

export const jan = (d: number) => `2027-01-${String(d).padStart(2, '0')}`;

/** Open the «Год с собой» stand on a given January 2027 day (placeholder content only). */
export async function openStand(page: Page, day: number, o: { lang?: Lang; hour?: number; storage?: 'blocked' | 'full' } = {}) {
  await page.clock.install({ time: standDay(day, o.hour ?? 12) });
  if (o.storage) await breakStorage(page, o.storage);
  const god = new GodPage(page, ROUTES.standGod);
  await god.open({ lang: o.lang });
  return god;
}

/** Open a door, type an answer into its first text field and close the window. */
export async function answerDoor(god: GodPage, key: string, text: string) {
  await god.door(key).click();
  await god.page.locator('#veil.on').waitFor();
  await god.answer(text);
  await god.closeSheet();
}

/** A date key of any day of the year, 'YYYY-MM-DD'. */
export const day = (m: number, d: number, y = 2027) => `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;

/**
 * Open the stand on any day, through its date panel (since 8 Dec 2026): the day lives in the stand key
 * 'god-stand-day' (local time) and the stand runs on from there. `answers` are seeded as opened and answered
 * windows of the year of that day.
 */
export async function openStandAt(page: Page, iso: string, o: { lang?: Lang; answers?: Record<string, string>; year?: number; letters?: Record<string, string> } = {}) {
  const seed: Record<string, unknown> = { 'god-stand-day': iso };
  if (o.answers || o.letters) {
    const y = o.year ?? +iso.slice(0, 4);
    const opened: Record<string, number> = {}, ans: Record<string, Record<string, string>> = {}, t: Record<string, number> = {};
    for (const [k, v] of Object.entries(o.answers ?? {})) { opened[k] = 1; ans[k] = { 0: v }; t[k] = 1; }
    seed[`god-${y}`] = { opened, ans, t, start: `${y}-01-01`, letters: o.letters ?? {}, lt: {} };
  }
  await seedStorage(page, seed, { stand: true });
  const god = new GodPage(page, ROUTES.standGod);
  await god.open({ lang: o.lang });
  return god;
}
