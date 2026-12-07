import { test, expect } from '../../src/fixtures/test';
import { HubPage } from '../../src/pages/HubPage';

/**
 * Lightweight performance budgets. Not a lab benchmark: these catch regressions such as a huge
 * image slipping in or a blocking script, on every device profile.
 */
test.describe('Hub · performance budgets @perf', () => {
  // No fake clock here: Playwright's clock also replaces `performance`, which these tests measure.

  test('HTML stays under 80 KB and the page under 1.5 MB in total', async ({ page }) => {
    const hub = new HubPage(page);
    await hub.open();
    await page.waitForLoadState('networkidle');
    const sizes = await page.evaluate(() => {
      const nav = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming;
      const res = performance.getEntriesByType('resource') as PerformanceResourceTiming[];
      return { html: nav.decodedBodySize, total: nav.decodedBodySize + res.reduce((s, r) => s + (r.decodedBodySize || 0), 0) };
    });
    expect(sizes.html).toBeLessThan(80 * 1024);
    expect(sizes.total).toBeLessThan(1.5 * 1024 * 1024);
  });

  test('makes fewer than 25 requests', async ({ page, network }) => {
    const hub = new HubPage(page);
    await hub.open();
    await page.waitForLoadState('networkidle');
    expect(network.requests.length).toBeLessThan(25);
  });

  test('DOM is ready within 3 seconds', async ({ page }) => {
    const hub = new HubPage(page);
    await hub.open();
    const t = await page.evaluate(() => (performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming).domContentLoadedEventEnd);
    expect(t).toBeLessThan(3000);
  });

  test('no layout shift after load (CLS < 0.1)', async ({ page, browserName }) => {
    test.skip(browserName !== 'chromium', 'Layout Instability API is Chromium-only');
    await page.addInitScript(() => {
      (window as unknown as { __cls: number }).__cls = 0;
      new PerformanceObserver((l) => {
        for (const e of l.getEntries() as (PerformanceEntry & { value: number; hadRecentInput: boolean })[]) if (!e.hadRecentInput) (window as unknown as { __cls: number }).__cls += e.value;
      }).observe({ type: 'layout-shift', buffered: true });
    });
    const hub = new HubPage(page);
    await hub.open();
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(1000);
    expect(await page.evaluate(() => (window as unknown as { __cls: number }).__cls)).toBeLessThan(0.1);
  });

  test('images declare their size and lazy-load below the fold', async ({ page }) => {
    const hub = new HubPage(page);
    await hub.open();
    const bad = await page.$$eval('img', (imgs) => imgs.filter((i) => !i.getAttribute('width') || !i.getAttribute('height')).map((i) => i.src));
    expect(bad).toEqual([]);
    await expect(page.locator('footer img')).toHaveAttribute('loading', 'lazy');
  });
});
