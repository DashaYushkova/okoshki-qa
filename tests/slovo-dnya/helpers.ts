import type { Page } from '@playwright/test';
import { ROUTES } from '../../src/data/routes';
import type { Lang } from '../../src/pages/BasePage';
import { SlovoPage } from '../../src/pages/SlovoPage';
import { standDay } from '../../src/utils/dates';
import { breakStorage, seedStorage } from '../../src/utils/storage';

export const WEEKDAYS_2027_JAN = ['пятница', 'суббота', 'воскресенье', 'понедельник', 'вторник', 'среда', 'четверг'];

/**
 * Open the «Слово дня» stand on a January 2027 day. `idx` puts a given sheet on top
 * (-1 = the cover, 0 = 1 January …) as if the visitor had torn up to there earlier.
 */
export async function openStand(page: Page, day: number, o: { lang?: Lang; idx?: number; seed?: Record<string, unknown>; storage?: 'blocked' | 'full' } = {}) {
  await page.clock.install({ time: standDay(day) });
  const seed: Record<string, unknown> = { ...(o.seed ?? {}) };
  if (o.idx !== undefined) seed['slovo-2027-idx'] = o.idx;
  if (Object.keys(seed).length) await seedStorage(page, seed, { stand: true });
  if (o.storage) await breakStorage(page, o.storage);
  const slovo = new SlovoPage(page, ROUTES.standSlovo);
  await slovo.open({ lang: o.lang });
  await slovo.ready();
  return slovo;
}
