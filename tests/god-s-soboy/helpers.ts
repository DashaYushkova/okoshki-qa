import type { Page } from '@playwright/test';
import { ROUTES } from '../../src/data/routes';
import { GodPage } from '../../src/pages/GodPage';
import type { Lang } from '../../src/pages/BasePage';
import { standDay } from '../../src/utils/dates';
import { breakStorage } from '../../src/utils/storage';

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
