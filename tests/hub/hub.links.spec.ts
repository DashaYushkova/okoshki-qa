import { test, expect } from '../../src/fixtures/test';
import { BASE_URL } from '../../src/config/env';
import { HubPage } from '../../src/pages/HubPage';
import { at } from '../../src/utils/dates';

const EXTERNAL = [
  { name: 'author LinkedIn', href: 'https://www.linkedin.com/in/dasha-yushkova/' },
  { name: 'Instagram', href: 'https://www.instagram.com/okoshki.space/' },
  { name: 'project LinkedIn', href: 'https://www.linkedin.com/company/okoshki/' },
  { name: 'PayPal', href: 'https://paypal.me/okoshki' },
  { name: 'Boosty', href: 'https://boosty.to/okoshki/donate' },
];

test.describe('Hub · links and navigation @e2e', () => {
  test.beforeEach(async ({ page }) => {
    await page.clock.install({ time: at(2026, 12, 10) });
  });

  test('«Итоги года» opens on okoshki.space, next to the other calendars', async ({ page }) => {
    const hub = new HubPage(page);
    await hub.open();
    await expect(hub.itogi).toHaveAttribute('href', 'itogi/');
    expect(await hub.itogi.evaluate((a) => (a as HTMLAnchorElement).href)).toBe(`${BASE_URL}/itogi/`);
    await expect(hub.itogi).not.toHaveAttribute('target', '_blank');
  });

  for (const l of EXTERNAL) {
    test(`${l.name} link opens in a new tab safely`, async ({ page }) => {
      const hub = new HubPage(page);
      await hub.open();
      const a = page.locator(`a[href="${l.href}"]`);
      await expect(a).toHaveCount(1);
      await expect(a).toHaveAttribute('target', '_blank');
      await expect(a).toHaveAttribute('rel', /noopener/);
      await expect(a).toBeVisible();
    });
  }

  test('every external link opens in a new tab with rel=noopener', async ({ page }) => {
    const hub = new HubPage(page);
    await hub.open();
    const bad = await page.$$eval('a[href^="http"]', (els) =>
      (els as HTMLAnchorElement[]).filter((a) => !a.href.startsWith(location.origin) && (a.target !== '_blank' || !/noopener/.test(a.rel))).map((a) => a.href),
    );
    expect(bad).toEqual([]);
  });

  test('the e-mail link is assembled by script (no plain address in the HTML)', async ({ page, request }) => {
    const html = await (await request.get('/')).text();
    expect(html).not.toContain('dasha@okoshki.space');
    const hub = new HubPage(page);
    await hub.open();
    await expect(hub.mail).toHaveAttribute('href', 'mailto:dasha@okoshki.space');
    await expect(hub.mail.locator('span')).toHaveText('dasha@okoshki.space');
  });

  test('upcoming calendars are not links yet', async ({ page }) => {
    const hub = new HubPage(page);
    await hub.open();
    await expect(hub.soonCards).toHaveCount(4);
    await expect(hub.soon.locator('a')).toHaveCount(0);
  });

  test('clicking «Год с собой» opens the calendar in the same language', async ({ page }) => {
    const hub = new HubPage(page);
    await hub.open();
    await hub.god.click();
    await expect(page).toHaveURL(/\/god-s-soboy\/\?lang=ru$/);
    await expect(page.locator('h1')).toHaveText('Год с собой');
  });

  test('clicking «Год с собой» on the English hub opens it in English', async ({ page }) => {
    const hub = new HubPage(page);
    await hub.open({ lang: 'en' });
    await hub.god.click();
    await expect(page).toHaveURL(/\/god-s-soboy\/\?lang=en$/);
    await expect(page.locator('h1')).toHaveText('A Year With Yourself');
  });

  test('clicking «Слово дня» opens the tear-off calendar', async ({ page }) => {
    const hub = new HubPage(page);
    await hub.open();
    await hub.slovo.click();
    await expect(page).toHaveURL(/\/slovo-dnya\/\?lang=ru$/);
    await expect(page).toHaveTitle(/Слово дня/);
  });

  test('keyboard users can reach and open a calendar card', async ({ page, browserName }) => {
    test.skip(browserName === 'webkit', 'Safari skips links on Tab unless "Press Tab to highlight each item" is enabled');
    const hub = new HubPage(page);
    await hub.open();
    await hub.god.focus();
    await expect(hub.god).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/\/god-s-soboy\//);
  });

  test('every same-site link and asset answers 200', async ({ page, request }) => {
    const hub = new HubPage(page);
    await hub.open();
    const urls = await page.evaluate(() => {
      const out = new Set<string>();
      document.querySelectorAll<HTMLAnchorElement>('a[href]').forEach((a) => a.href.startsWith(location.origin) && out.add(a.href.split('#')[0]));
      document.querySelectorAll<HTMLImageElement>('img[src]').forEach((i) => out.add(i.src));
      document.querySelectorAll<HTMLLinkElement>('link[rel~="icon"], link[rel="apple-touch-icon"], link[rel="manifest"]').forEach((l) => out.add(l.href));
      return [...out];
    });
    expect(urls.length).toBeGreaterThan(4);
    // «Итоги» is fetched by its own spoiler-safe suite (its page text holds the questions; no trace may keep it).
    for (const u of urls.filter((x) => !x.startsWith(`${BASE_URL}/itogi/`))) expect((await request.get(u)).status(), u).toBe(200);
  });
});
