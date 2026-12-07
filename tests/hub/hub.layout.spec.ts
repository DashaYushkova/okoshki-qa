import { test, expect } from '../../src/fixtures/test';
import { HubPage } from '../../src/pages/HubPage';
import { at } from '../../src/utils/dates';
import { horizontalOverflow } from '../../src/utils/layout';
import { KNOWN_LAYOUT } from '../../src/data/known-issues';

const known = KNOWN_LAYOUT.hubTitle320;

test.describe('Hub · responsive layout @ui', () => {
  test.beforeEach(async ({ page }) => {
    await page.clock.install({ time: at(2026, 12, 10) });
  });

  for (const lang of ['ru', 'en'] as const) {
    test(`nothing sticks out horizontally · ${lang.toUpperCase()}`, async ({ page }, testInfo) => {
      const hub = new HubPage(page);
      await hub.open({ lang });
      const ignore = known.projects.includes(testInfo.project.name) ? [known.selector] : [];
      expect(await horizontalOverflow(page, ignore)).toEqual([]);
    });
  }

  test('known issue: the Russian heading fits a 320 px Safari screen', async ({ page }, testInfo) => {
    test.skip(!known.projects.includes(testInfo.project.name), 'confirmed only on the listed devices');
    test.fail(true, known.why + ' — see docs/FINDINGS.md');
    const hub = new HubPage(page);
    await hub.open({ lang: 'ru' });
    expect(await horizontalOverflow(page)).toEqual([]);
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
    const hub = new HubPage(page);
    await hub.open();
    const tops = await Promise.all((await hub.cards.all()).map(async (c) => (await c.boundingBox())!.y));
    const vw = page.viewportSize()!.width;
    if (vw >= 1000) expect(new Set(tops.map(Math.round)).size).toBe(1);
    if (vw < 620) expect(new Set(tops.map(Math.round)).size).toBe(3);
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

  test('upcoming cards use 4 columns on desktop', async ({ page }) => {
    const hub = new HubPage(page);
    await hub.open();
    const vw = page.viewportSize()!.width;
    test.skip(vw < 1000, 'desktop layout only');
    const tops = await Promise.all((await hub.soonCards.all()).map(async (c) => Math.round((await c.boundingBox())!.y)));
    expect(new Set(tops).size).toBe(1);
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
