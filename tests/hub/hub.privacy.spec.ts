import { test, expect } from '../../src/fixtures/test';
import { BASE_URL, IS_LIVE } from '../../src/config/env';
import { GOOGLE_FONTS } from '../../src/data/routes';
import { DECLARED_ANALYTICS, isDeclaredAnalytics } from '../../src/data/known-issues';
import { HubPage } from '../../src/pages/HubPage';
import { at } from '../../src/utils/dates';
import { storageKeys } from '../../src/utils/storage';

/**
 * The hub promises: no sign-up, no accounts, no ads, and visits counted only anonymously (technically:
 * Cloudflare's cookieless counter, not named on the page since 7 Dec 2026). These tests hold it to exactly that.
 */
test.describe('Hub · privacy promises @privacy', () => {
  test.beforeEach(async ({ page }) => {
    await page.clock.install({ time: at(2026, 12, 10) });
  });

  test('talks only to its own host and Google Fonts', async ({ page, network }) => {
    const hub = new HubPage(page);
    await hub.open();
    await hub.switchTo('en');
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight)); // lazy images
    await page.waitForLoadState('networkidle');
    // Google Fonts and the declared Cloudflare visit counter are the only third parties.
    expect(network.foreignHosts([new URL(BASE_URL).hostname], [...GOOGLE_FONTS, ...DECLARED_ANALYTICS.cloudflare.hosts])).toEqual([]);
  });

  test('sends nothing but the declared anonymous visit count: no other POST, beacons or pixels', async ({ page, network }) => {
    const hub = new HubPage(page);
    await hub.open();
    await hub.copyButtons.first().click();
    await hub.switchTo('en');
    await page.waitForLoadState('networkidle');
    expect(network.outgoingWrites().map((r) => r.url()).filter((u) => !isDeclaredAnalytics(u))).toEqual([]);
    expect(network.requests.map((r) => r.url()).filter((u) => /collect|analytics|gtag|pixel|metrika|beacon/i.test(u) && !isDeclaredAnalytics(u))).toEqual([]);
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
    expect(foreign.filter((u) => !isDeclaredAnalytics(u))).toEqual([]);
  });

  test('the privacy note discloses the anonymous visit counter, in both languages', async ({ page }) => {
    const hub = new HubPage(page);
    await hub.open({ lang: 'ru' });
    await expect(hub.footer).toContainText('посещения считаются только анонимно');
    await expect(hub.footer).not.toContainText('Cloudflare');
    await expect(hub.footer).not.toContainText('аналитики');
    await hub.switchTo('en');
    await expect(hub.footer).toContainText('visits are counted only anonymously');
    await expect(hub.footer).not.toContainText('Cloudflare');
    await expect(hub.footer).not.toContainText('no analytics');
  });

  test('in production the only analytics is the declared cookieless counter @live', async ({ page, context, network }) => {
    test.skip(!IS_LIVE, 'the counter is added by the Cloudflare proxy in production only');
    for (const path of ['/', '/god-s-soboy/', '/slovo-dnya/', '/subboty/']) {
      await page.goto(path);
      await page.waitForLoadState('networkidle');
    }
    const trackers = network.requests.map((r) => r.url()).filter((u) => /analytics|insights|rum|collect|beacon|pixel|metrika|gtag/i.test(u));
    expect(trackers.filter((u) => !isDeclaredAnalytics(u))).toEqual([]);
    expect(await context.cookies()).toEqual([]);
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
