import type { Page } from '@playwright/test';
import { ROUTES } from '../../src/data/routes';
import { HubPage } from '../../src/pages/HubPage';
import { release } from '../../src/utils/release';
import { seedStorage } from '../../src/utils/storage';

/**
 * Since the release of 9 Dec 2026 (site 75e1982, «(stand 7e448fd)») the real hub and the stands' hub run the same
 * code, so the card checks run on both. Tests name the day the page shows; `clockFor` turns it into the browser
 * clock: the real hub reads the clock as it is, the stands' hub adds 25 days to it (and stops at the end of January
 * 2027 unless `liftStandStop` lifts that stop in the page it receives; the site is untouched).
 */
export type Target = { env: 'stand' | 'prod'; route: string; title: string };
export const TARGETS: Target[] = [
  { env: 'stand', route: ROUTES.standHub, title: 'Stands hub /test/' },
  { env: 'prod', route: ROUTES.hub, title: 'Hub, production' },
];

const STAND_SHIFT = 25 * 864e5;
export const noon = (day: string) => new Date(`${day}T12:00:00+04:00`);
export const clockFor = (t: Target, day: string) => (t.env === 'stand' ? new Date(noon(day).getTime() - STAND_SHIFT) : noon(day));

/** The stands' hub stops its clock at the end of January 2027; lift that stop so any day can be shown. */
export async function liftStandStop(page: Page) {
  await page.route((u) => u.pathname === '/test/' || u.pathname === '/test/index.html', async (route) => {
    const res = await route.fetch();
    const html = await res.text();
    const stop = 'END=new D(2027,1,1).getTime()-6e4';
    if (!html.includes(stop)) throw new Error('the stand hub clock stop has changed: update liftStandStop()');
    await route.fulfill({ response: res, body: html.replace(stop, 'END=Infinity') });
  });
}

/** Open the hub of `t` on `day` (YYYY-MM-DD, noon in Tbilisi) with `seed` in its storage. */
export async function openOn(page: Page, t: Target, day: string, seed: Record<string, unknown> = {}, lang?: 'ru' | 'en') {
  if (t.env === 'stand') await liftStandStop(page);
  await seedStorage(page, seed, { stand: t.env === 'stand' });
  await page.clock.install({ time: clockFor(t, day) });
  const hub = new HubPage(page, t.route);
  await hub.open({ lang });
  return hub;
}

/** Move an open hub to another day and reload it. */
export async function moveTo(page: Page, t: Target, day: string) {
  await page.clock.setSystemTime(clockFor(t, day));
  await page.reload();
  return new HubPage(page, t.route);
}

/**
 * Whether `t` shows the next main page (god/hub-next: sections by date, the «Одна привычка» card): the stands' hub
 * always (since 929c585), production from its release (src/utils/release.ts; Dasha, 13 Dec 2026, 23:04).
 */
export const isNext = async (t: Target) => t.env === 'stand' || (await release()).nextHub;
