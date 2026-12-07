import { test, expect } from '../../src/fixtures/test';
import { openStand } from './helpers';

test.describe('Слово дня · offline (service worker) @pwa', () => {
  test.use({ reducedMotion: 'reduce' });
  test.skip(({ browserName }) => browserName !== 'chromium', 'service worker checks run in Chromium');

  test('precaches every style, icon and font in a "test-slovo-" cache', async ({ page }) => {
    await openStand(page, 2);
    await page.evaluate(() => navigator.serviceWorker.ready);
    await expect.poll(async () => page.evaluate(async () => {
      const k = (await caches.keys()).find((x) => x.startsWith('test-slovo-'));
      return k ? (await (await caches.open(k)).keys()).length : 0;
    })).toBeGreaterThanOrEqual(25);
  });

  test('opens and tears without internet after the first visit', async ({ page, context }) => {
    const slovo = await openStand(page, 3, { idx: 0 });
    await page.evaluate(() => navigator.serviceWorker.ready);
    await page.reload();
    await context.setOffline(true);
    await slovo.reload();
    await slovo.ready();
    await slovo.tearByKey();
    await expect(slovo.date.locator('.n')).toHaveText('2');
    await context.setOffline(false);
  });
});
