import { test, expect } from '../../src/fixtures/test';
import { HubPage } from '../../src/pages/HubPage';
import { at } from '../../src/utils/dates';
import { settle } from '../../src/utils/layout';
import { release } from '../../src/utils/release';

/**
 * The «Одна привычка» card plays a looped video over its still (stand dfddfa8 / 5519616, 17 Dec 2026; production from the
 * release after it): any frame may be on screen, so snapshots hide the video and keep the still under it. The video has
 * its own test in hub.stand.spec.ts.
 */
const stillCardVideo = (page: import('@playwright/test').Page) => page.addStyleTag({ content: '.pic.hab > video { visibility: hidden !important; }' });

/**
 * Visual regression: pixel snapshots of the hub on every device.
 * Baselines live in /snapshots and are refreshed with the "Update snapshots" workflow.
 * The clock is frozen so date-dependent chips never change the picture.
 */
/**
 * The next main page (god/hub-next) has its own baselines, «…-next.png»: production keeps the old ones until its release
 * (src/utils/release.ts), and the first run after it creates the new ones (CI runs with --update-snapshots=missing and
 * commits first-time baselines), so the release does not turn this red. Look the new ones over after the release.
 */
const sfx = async () => ((await release()).nextHub ? '-next' : '');

test.describe('Hub · visual snapshots @visual', () => {
  test.beforeEach(async ({ page }) => {
    await page.clock.install({ time: at(2026, 12, 10) });
  });

  for (const lang of ['ru', 'en'] as const) {
    test(`first screen · ${lang}`, async ({ page }) => {
      const hub = new HubPage(page);
      await hub.open({ lang });
      await settle(page);
      await stillCardVideo(page);
      await expect(page).toHaveScreenshot(`hub-first-screen-${lang}${await sfx()}.png`);
    });

    test(`full page · ${lang}`, async ({ page }) => {
      const hub = new HubPage(page);
      await hub.open({ lang });
      await settle(page);
      await stillCardVideo(page);
      await expect(page).toHaveScreenshot(`hub-full-${lang}${await sfx()}.png`, { fullPage: true });
    });
  }

  test('calendar cards', async ({ page }) => {
    const hub = new HubPage(page);
    await hub.open();
    await settle(page);
    await stillCardVideo(page);
    await expect((await release()).nextHub ? page.locator('#rows') : hub.calendars).toHaveScreenshot(`hub-cards${await sfx()}.png`);
  });

  test('upcoming calendars', async ({ page }) => {
    const hub = new HubPage(page);
    await hub.open();
    await hub.soon.scrollIntoViewIfNeeded();
    await settle(page);
    await stillCardVideo(page);
    await expect(hub.soon).toHaveScreenshot(`hub-soon${await sfx()}.png`);
  });

  test('footer with contacts and support', async ({ page }) => {
    const hub = new HubPage(page);
    await hub.open();
    await hub.footer.scrollIntoViewIfNeeded();
    await settle(page);
    await stillCardVideo(page);
    await expect(hub.footer).toHaveScreenshot(`hub-footer${await sfx()}.png`);
  });

  test('card with personal progress', async ({ page }) => {
    await page.addInitScript(() => {
      if (!localStorage.getItem('god-2027')) localStorage.setItem('god-2027', JSON.stringify({ opened: { '2027-01-01': 1, '2027-01-02': 1, '2027-01-03': 1 }, ans: { '2027-01-01': { 0: 'x' } } }));
    });
    const hub = new HubPage(page);
    await hub.open();
    await settle(page);
    await stillCardVideo(page);
    await expect(hub.god).toHaveScreenshot(`hub-god-card-progress${await sfx()}.png`);
  });

  // opened «Итоги» windows each show a piece of one glowing star (hub only: no calendar content)
  for (const n of [12, 31]) {
    test(`«Итоги» preview with ${n} windows opened`, async ({ page }) => {
      await page.clock.setSystemTime(at(2026, 12, 31));
      await page.addInitScript((n) => {
        const opened: Record<number, number> = {};
        for (let d = 1; d <= n; d++) opened[d] = 1;
        if (!localStorage.getItem('itogi-2026')) localStorage.setItem('itogi-2026', JSON.stringify({ opened, ans: {} }));
      }, n);
      const hub = new HubPage(page);
      await hub.open();
      await expect(hub.picItogi.locator('.doors i.on')).toHaveCount(n);
      await settle(page);
      await stillCardVideo(page);
      await expect(hub.picItogi).toHaveScreenshot(`hub-itogi-preview-${n}${await sfx()}.png`);
    });
  }
});

/** The stands' hub /test/ as pixel snapshots (Dasha, 10 Dec 2026, 19:59): what waits for the next release shows here first. */
test.describe('Stands hub · visual snapshots @visual', () => {
  test.beforeEach(async ({ page }) => {
    await page.clock.install({ time: at(2026, 12, 10) });
  });
  for (const lang of ['ru', 'en'] as const) {
    test(`first screen · ${lang}`, async ({ page }) => {
      await new HubPage(page, '/test/').open({ lang });
      await settle(page);
      await stillCardVideo(page);
      await expect(page).toHaveScreenshot(`stand-hub-first-screen-${lang}.png`);
    });
    test(`full page · ${lang}`, async ({ page }) => {
      await new HubPage(page, '/test/').open({ lang });
      await settle(page);
      await stillCardVideo(page);
      await expect(page).toHaveScreenshot(`stand-hub-full-${lang}.png`, { fullPage: true });
    });
  }
});
