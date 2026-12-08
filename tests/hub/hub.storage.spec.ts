import { test, expect } from '../../src/fixtures/test';
import { HubPage } from '../../src/pages/HubPage';
import { at } from '../../src/utils/dates';
import { breakStorage } from '../../src/utils/storage';

/** The hub only reads progress and the language; a browser that can’t store anything must not break it. */
test.describe('Hub · when the browser can’t save @e2e', () => {
  for (const how of ['blocked', 'full'] as const) {
    test(`storage ${how}: the page shows its calendars, without progress lines`, async ({ page }) => {
      await page.clock.install({ time: at(2026, 12, 8) });
      await breakStorage(page, how);
      const hub = new HubPage(page);
      await hub.open();
      await expect(hub.cards).toHaveCount(3);
      for (const m of [hub.mineItogi, hub.mineGod, hub.mineSlovo]) await expect(m).toBeHidden();
      await expect(hub.picItogi.locator('.doors i.on')).toHaveCount(0);
    });

    test(`storage ${how}: the language switch and ?lang=en still work`, async ({ page }) => {
      await page.clock.install({ time: at(2026, 12, 8) });
      await breakStorage(page, how);
      const hub = new HubPage(page);
      await hub.open({ lang: 'en' });
      await expect(page.locator('html')).toHaveAttribute('lang', 'en');
      await hub.langButton('ru').click();
      await expect(page.locator('html')).toHaveAttribute('lang', 'ru');
    });
  }
});
