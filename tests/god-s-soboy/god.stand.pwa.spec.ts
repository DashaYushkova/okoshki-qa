import { test, expect } from '../../src/fixtures/test';
import { BASE_URL } from '../../src/config/env';
import { expectReleaseReachesReturningVisitor } from '../../src/utils/pwa';
import { openStand } from './helpers';

/**
 * Offline mode: installed calendars must open without internet.
 * Service-worker network interception is only observable in Chromium, so these run in Chrome profiles.
 */
test.describe('Год с собой · offline (service worker) @pwa', () => {
  test.use({ reducedMotion: 'reduce' });
  test.skip(({ browserName }) => browserName !== 'chromium', 'service worker checks run in Chromium');

  test('registers its own service worker scoped to the stand', async ({ page }) => {
    await openStand(page, 2);
    const reg = await page.evaluate(async () => {
      const r = await navigator.serviceWorker.ready;
      return { scope: r.scope, script: r.active?.scriptURL };
    });
    expect(reg.scope).toMatch(/\/test\/god-s-soboy\/$/);
    expect(reg.script).toMatch(/\/test\/god-s-soboy\/sw\.js$/);
  });

  test('precaches the app shell in a "test-god-" cache', async ({ page }) => {
    await openStand(page, 2);
    await page.evaluate(() => navigator.serviceWorker.ready);
    await expect.poll(() => page.evaluate(() => caches.keys())).toEqual(expect.arrayContaining([expect.stringMatching(/^test-god-v\d+$/)]));
    const urls = await page.evaluate(async () => {
      const k = (await caches.keys()).find((x) => x.startsWith('test-god-'))!;
      return (await (await caches.open(k)).keys()).map((r) => new URL(r.url).pathname);
    });
    expect(urls).toEqual(expect.arrayContaining(['/test/god-s-soboy/', '/test/god-s-soboy/index.html', '/test/god-s-soboy/manifest.webmanifest']));
  });

  test('opens without internet after the first visit', async ({ page, context }) => {
    const god = await openStand(page, 2);
    await page.evaluate(() => navigator.serviceWorker.ready);
    await page.reload(); // let the worker control the page
    await context.setOffline(true);
    await god.reload();
    await expect(god.h1).toHaveText('Год с собой');
    await expect(god.doors).toHaveCount(31);
    await context.setOffline(false);
  });

  test('an update never deletes another calendar’s offline copy', async ({ page }) => {
    await openStand(page, 2);
    await page.evaluate(async () => {
      await caches.open('slovo-v1');
      await caches.open('god-v1');
      await caches.open('test-god-v0');
    });
    // Re-run the worker's activate step by registering it again under a fresh URL.
    await page.evaluate(async () => {
      const r = await navigator.serviceWorker.register('sw.js?v=update-test');
      await new Promise<void>((res) => {
        const w = r.installing || r.waiting || r.active!;
        if (w.state === 'activated') return res();
        w.addEventListener('statechange', () => w.state === 'activated' && res());
      });
    });
    const keys = await page.evaluate(() => caches.keys());
    expect(keys).toContain('slovo-v1'); // another calendar
    expect(keys).toContain('god-v1'); // the real calendar
    expect(keys).not.toContain('test-god-v0'); // its own old version is cleaned up
  });
});

test('Год с собой: a release reaches someone who already has the calendar: new page on the next visit, offline too @pwa', async ({ browser, browserName }) => {
  test.skip(browserName !== 'chromium', 'routing the service worker script needs Chromium');
  await expectReleaseReachesReturningVisitor(browser, BASE_URL, '/test/god-s-soboy/', 'test-god-');
});

