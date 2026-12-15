import { test, expect } from '../src/fixtures/test';
import { HubPage } from '../src/pages/HubPage';
import { at } from '../src/utils/dates';
import { release } from '../src/utils/release';

/**
 * Seed for the Playwright test agents (planner / generator / healer, see .claude/agents).
 * The agents run this first to get a page in the same environment the suite uses:
 * project fixtures, Tbilisi time zone, Russian locale and a frozen clock.
 */
test.describe('Seed', () => {
  test('seed @smoke', async ({ page }) => {
    await page.clock.install({ time: at(2026, 12, 10) });
    const hub = new HubPage(page);
    await hub.open();
    // four since the release of 11 Dec 2026 (15d8711); five with «Одна привычка» on the next main page (2ff7aeb, 15 Dec)
    await expect(hub.cards.filter({ visible: true })).toHaveCount((await release()).nextHub ? 5 : 4);
  });
});
