import { test, expect } from '../../src/fixtures/test';
import { release } from '../../src/utils/release';
import { HubPage } from '../../src/pages/HubPage';
import { at } from '../../src/utils/dates';

/**
 * Each calendar card shows a status chip that depends on today's date. Since the release of 9 Dec 2026 (site 75e1982)
 * the chips have Dasha's texts of site dc776d7 («Открыто до 31 января», «Весь 2027-й год»…); the table of the whole
 * cycle, with the edges between years, runs on the real hub and on the stands' hub in hub.cards.spec.ts.
 */
test.describe('Hub · status chips follow the calendar @e2e', () => {
  test('the chip updates its language when the switch is pressed', async ({ page }) => {
    await page.clock.install({ time: at(2026, 12, 10) });
    const hub = new HubPage(page);
    await hub.open();
    // the next main page (production since its release, src/utils/release.ts): «Доступен с 1 января» (05a560a)
    const next = (await release()).nextHub;
    await expect(hub.chipGod).toHaveText(next ? 'Доступен с 1 января' : 'Старт 1 января 2027');
    await hub.switchTo('en');
    await expect(hub.chipGod).toHaveText(next ? 'Available starting January 1' : 'Starts January 1, 2027');
  });
});
