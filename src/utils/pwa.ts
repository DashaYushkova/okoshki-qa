import { expect, type Browser } from '@playwright/test';
import { blockVisitCounter } from './visits';

/**
 * A release for someone who already has the calendar (opened before or installed on the phone; Dasha, 8 Dec 2026:
 * «у кого календарь уже открыт или установлен, после выкладки должна прийти новая версия»). The page is served
 * network-first by the service worker, so a new version must show on the very next visit, and stay available
 * offline afterwards; a second release must replace it again (nothing stale is kept). The worker's own update
 * (new cache name, skipWaiting, clients.claim, old caches cleaned) is checked statically in the *.static specs:
 * browsers do not let a test route the worker's update request.
 */
export async function expectReleaseReachesReturningVisitor(browser: Browser, baseURL: string, path: string, prefix: string) {
  const FLAG = 'PW_EXPERIMENTAL_SERVICE_WORKER_NETWORK_EVENTS';
  const before = process.env[FLAG];
  process.env[FLAG] = '1';
  const context = await browser.newContext({ baseURL, serviceWorkers: 'allow' });
  await blockVisitCounter(context);
  try {
    const page = await context.newPage();
    let release = 0;
    await context.route(new RegExp(`${path.replace(/[/.]/g, '\\$&')}(\\?.*)?$`), async (route) => {
      const res = await route.fetch();
      const body = await res.text();
      await route.fulfill({ response: res, body: release ? body.replace('<head>', `<head><meta name="qa-release" content="${release}">`) : body });
    });
    const marker = page.locator('meta[name="qa-release"]');

    // 1. A first visit: the calendar is installed and cached.
    await page.goto(path);
    await page.waitForFunction(async () => (await navigator.serviceWorker.getRegistration())?.active?.state === 'activated', null, { timeout: 30_000 });
    expect((await page.evaluate(() => caches.keys())).some((k) => k.startsWith(prefix)), `a ${prefix}… cache`).toBe(true);
    // Come back until the page is controlled by its worker, as a returning visitor's is. Right after activation
    // Chromium sometimes loads the next navigation without it (about one run in five in CI and locally); this
    // is only the starting point of the test, the release checks below are unchanged.
    await expect.poll(async () => {
      await page.reload();
      return page.evaluate(() => !!navigator.serviceWorker.controller);
    }, { timeout: 30_000, intervals: [250, 1000, 2000] }).toBe(true);
    await expect(marker).toHaveCount(0);

    // 2. A release: the very next visit shows it, and it then opens offline too.
    release = 2;
    await page.reload();
    await expect(marker).toHaveAttribute('content', '2');
    await context.setOffline(true);
    await page.reload();
    await expect(marker).toHaveAttribute('content', '2');

    // 3. The next release replaces it again: nothing stale is kept.
    await context.setOffline(false);
    release = 3;
    await page.reload();
    await expect(marker).toHaveAttribute('content', '3');
  } finally {
    await context.close();
    if (before === undefined) delete process.env[FLAG];
    else process.env[FLAG] = before;
  }
}
