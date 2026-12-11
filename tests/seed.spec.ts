import { test, expect } from '../src/fixtures/test';
import { HubPage } from '../src/pages/HubPage';
import { at } from '../src/utils/dates';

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
    await expect(hub.cards).toHaveCount(4); // four since the release of 11 Dec 2026 (15d8711): «Офлайн-субботы» joined
  });
});
