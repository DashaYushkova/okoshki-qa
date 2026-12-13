import { test, expect } from '../../src/fixtures/test';
import { release } from '../../src/utils/release';
import { HubPage } from '../../src/pages/HubPage';
import { at } from '../../src/utils/dates';
import { breakStorage } from '../../src/utils/storage';

/** The hub only reads progress and the language; a browser that can’t store anything must not break it. */
test.describe('Hub · when the browser can’t save @e2e', () => {
  for (const how of ['blocked', 'full'] as const) {
    // Since the release of 9 Dec 2026 (site 75e1982) a running calendar shows its progress even at zero: with no
    // storage the page reads as «nothing yet», exactly as for a new visitor.
    test(`storage ${how}: the page shows its calendars as for a new visitor, progress at zero`, async ({ page }) => {
      await page.clock.install({ time: at(2026, 12, 8) });
      await breakStorage(page, how);
      const hub = new HubPage(page);
      await hub.open();
      await expect(hub.cards.filter({ visible: true })).toHaveCount((await release()).nextHub ? 5 : 4); // + «Одна привычка» on the next main page
      await expect(hub.mineItogi.locator('.mh')).toHaveText('Твои итоги 2026:');
      await expect(hub.mineItogi.locator('ul.ml > li')).toHaveText(['открыто 0 окон из 31', 'ждут ответа: 8']);
      await expect(hub.mineGod).toHaveText('До старта 24 дня');
      await expect(hub.mineSlovo).toHaveText('До первого листка 24 дня');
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
