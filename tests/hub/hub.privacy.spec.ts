import { test, expect } from '../../src/fixtures/test';
import { BASE_URL } from '../../src/config/env';
import { HubPage } from '../../src/pages/HubPage';
import { at } from '../../src/utils/dates';
import { storageKeys } from '../../src/utils/storage';

/** The hub promises: no sign-up, no analytics, no ads. These tests hold it to that. */
test.describe('Hub · privacy promises @privacy', () => {
  test.beforeEach(async ({ page }) => {
    await page.clock.install({ time: at(2026, 12, 10) });
  });

  test('talks only to its own host and Google Fonts', async ({ page, network }) => {
    const hub = new HubPage(page);
    await hub.open();
    await hub.switchTo('en');
    await page.mouse.wheel(0, 5000);
    await page.waitForLoadState('networkidle');
    expect(network.foreignHosts([new URL(BASE_URL).hostname])).toEqual([]);
  });

  test('sends nothing: no POST, beacons or pixels', async ({ page, network }) => {
    const hub = new HubPage(page);
    await hub.open();
    await hub.copyButtons.first().click();
    await hub.switchTo('en');
    await page.waitForLoadState('networkidle');
    expect(network.outgoingWrites().map((r) => `${r.method()} ${r.url()}`)).toEqual([]);
    expect(network.requests.filter((r) => /collect|analytics|gtag|pixel|metrika|beacon/i.test(r.url())).map((r) => r.url())).toEqual([]);
  });

  test('sets no cookies', async ({ page, context }) => {
    const hub = new HubPage(page);
    await hub.open();
    await page.waitForLoadState('networkidle');
    expect(await context.cookies()).toEqual([]);
  });

  test('stores nothing on a plain visit', async ({ page }) => {
    const hub = new HubPage(page);
    await hub.open();
    expect(await storageKeys(page)).toEqual([]);
  });

  test('stores only the language after switching it', async ({ page }) => {
    const hub = new HubPage(page);
    await hub.open();
    await hub.switchTo('en');
    expect(await storageKeys(page)).toEqual(['god-lang']);
  });

  test('has no third-party scripts, iframes or trackers in the markup', async ({ page }) => {
    const hub = new HubPage(page);
    await hub.open();
    const foreign = await page.$$eval('script[src], iframe, img[src]', (els) => els.map((e) => (e as HTMLScriptElement).src).filter((s) => s && new URL(s).origin !== location.origin));
    expect(foreign).toEqual([]);
  });

  test('works with JavaScript storage blocked (private mode)', async ({ page }) => {
    await page.addInitScript(() => {
      const deny = () => { throw new DOMException('denied', 'SecurityError'); };
      Object.defineProperty(window, 'localStorage', { configurable: true, get: deny });
    });
    const hub = new HubPage(page);
    await hub.open();
    await expect(hub.cards).toHaveCount(3);
    await hub.switchTo('en');
    expect(await hub.htmlLang()).toBe('en');
  });
});
