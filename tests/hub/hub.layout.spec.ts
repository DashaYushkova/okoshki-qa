import { test, expect } from '../../src/fixtures/test';
import { release } from '../../src/utils/release';
import { HubPage } from '../../src/pages/HubPage';
import { at } from '../../src/utils/dates';
import { horizontalOverflow } from '../../src/utils/layout';

test.describe('Hub · responsive layout @ui', () => {
  test.beforeEach(async ({ page }) => {
    await page.clock.install({ time: at(2026, 12, 10) });
  });

  for (const lang of ['ru', 'en'] as const) {
    test(`nothing sticks out horizontally · ${lang.toUpperCase()}`, async ({ page }) => {
      const hub = new HubPage(page);
      await hub.open({ lang });
      expect(await horizontalOverflow(page)).toEqual([]);
    });
  }

  test('the Russian heading fits inside its box (fixed 7 Dec 2026: overflowed 320 px screens)', async ({ page }) => {
    const hub = new HubPage(page);
    await hub.open({ lang: 'ru' });
    const [text, box] = await page.locator('h1').evaluate((h) => {
      const r = document.createRange(); r.selectNodeContents(h);
      return [r.getBoundingClientRect().width, h.getBoundingClientRect().width];
    });
    expect(text).toBeLessThanOrEqual(box + 0.5);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(page.viewportSize()!.width);
  });

  test('card pictures are painted (season scenes and doors)', async ({ page }) => {
    const hub = new HubPage(page);
    await hub.open();
    expect(await hub.picItogi.evaluate((e) => getComputedStyle(e).backgroundImage)).toContain('data:image/svg+xml');
    await expect(hub.picItogi.locator('.doors i')).toHaveCount(32);
    await expect(hub.picGod.locator('span')).toHaveCount(4); // four seasons side by side
    for (const s of await hub.picGod.locator('span').all()) expect(await s.evaluate((e) => (e as HTMLElement).style.background)).toContain('data:image/svg+xml');
  });

  test('pictures keep their 16:8.4 shape', async ({ page }) => {
    const hub = new HubPage(page);
    await hub.open();
    for (const pic of [hub.picItogi, hub.picGod, hub.picSlovo]) {
      const b = (await pic.boundingBox())!;
      expect(b.width / b.height).toBeCloseTo(16 / 8.4, 1);
    }
  });

  test('cards share a row on wide screens and stack on phones', async ({ page }) => {
    test.skip((await release()).nextHub, 'the next main page lays out rows by date: hub.stand.next.spec.ts › «every row is full», production too');
    const hub = new HubPage(page);
    await hub.open();
    const tops = await Promise.all((await hub.cards.all()).map(async (c) => (await c.boundingBox())!.y));
    const vw = page.viewportSize()!.width;
    // since the release of 11 Dec 2026 (15d8711): four calendars, two a row above 860 px, one a row below
    expect(new Set(tops.map(Math.round)).size).toBe(vw > 860 ? 2 : 4);
  });

  test('cards fit inside the viewport width', async ({ page }) => {
    const hub = new HubPage(page);
    await hub.open();
    const vw = page.viewportSize()!.width;
    for (const c of await hub.cards.all()) {
      const b = (await c.boundingBox())!;
      expect(b.x).toBeGreaterThanOrEqual(0);
      expect(b.x + b.width).toBeLessThanOrEqual(vw + 0.5);
    }
  });

  test('pictures repaint after the window is resized', async ({ page, isMobile }) => {
    test.skip(isMobile, 'phones do not resize windows');
    const hub = new HubPage(page);
    await hub.open();
    const before = await hub.picItogi.evaluate((e) => getComputedStyle(e).backgroundImage.length);
    await page.setViewportSize({ width: 700, height: 900 });
    await page.clock.runFor(400);
    await expect.poll(() => hub.picItogi.evaluate((e) => getComputedStyle(e).backgroundImage.length)).not.toBe(before);
    expect(await horizontalOverflow(page)).toEqual([]);
  });

  test('the author photo is a 64 px circle', async ({ page }) => {
    const hub = new HubPage(page);
    await hub.open();
    await hub.avatar.scrollIntoViewIfNeeded();
    const b = (await hub.avatar.boundingBox())!;
    expect(Math.round(b.width)).toBe(64);
    expect(Math.round(b.height)).toBe(64);
    expect(await hub.avatar.evaluate((e) => getComputedStyle(e).borderRadius)).toBe('50%');
    expect(await hub.avatar.evaluate((e: HTMLImageElement) => e.naturalWidth > 0 || e.loading === 'lazy')).toBe(true);
  });

  // since the release of 9 Dec 2026 (site 9351392 → 75e1982): two columns above 860 px, one up to 860 px; the widths
  // of the grid are checked in hub.cards.spec.ts, here on each device's own screen
  test('upcoming cards: a 2×2 grid above 860 px, one column up to 860 px', async ({ page }) => {
    const hub = new HubPage(page);
    await hub.open();
    const vw = page.viewportSize()!.width;
    const boxes = await Promise.all((await hub.soonCards.all()).map(async (c) => (await c.boundingBox())!));
    expect(boxes).toHaveLength(4);
    const cols = new Set(boxes.map((b) => Math.round(b.x))).size;
    expect(cols).toBe(vw > 860 ? 2 : 1);
  });

  test('long donation numbers wrap instead of overflowing', async ({ page }) => {
    const hub = new HubPage(page);
    await hub.open();
    const vw = page.viewportSize()!.width;
    for (const n of await page.locator('.pay .num').all()) {
      await n.scrollIntoViewIfNeeded();
      const b = (await n.boundingBox())!;
      expect(b.x + b.width).toBeLessThanOrEqual(vw + 0.5);
    }
  });
});
