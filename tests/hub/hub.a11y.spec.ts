import { test, expect } from '../../src/fixtures/test';
import { release } from '../../src/utils/release';
import { HubPage } from '../../src/pages/HubPage';
import { axeViolations } from '../../src/utils/a11y';
import { at } from '../../src/utils/dates';
import { smallTapTargets } from '../../src/utils/layout';

test.describe('Hub · accessibility @a11y', () => {
  test.beforeEach(async ({ page }) => {
    await page.clock.install({ time: at(2026, 12, 10) });
  });

  for (const lang of ['ru', 'en'] as const) {
    test(`no serious WCAG 2.1 AA violations · ${lang.toUpperCase()}`, async ({ page }, testInfo) => {
      const hub = new HubPage(page);
      await hub.open({ lang });
      expect(await axeViolations(page, testInfo)).toEqual([]);
    });
  }

  test('the page language is declared for screen readers', async ({ page }) => {
    const hub = new HubPage(page);
    await hub.open();
    expect(await hub.htmlLang()).toBe('ru');
    await expect(hub.langButton('ru')).toHaveAttribute('lang', 'ru');
    await expect(hub.langButton('en')).toHaveAttribute('lang', 'en');
  });

  test('the language switch is a labelled group of toggle buttons', async ({ page }) => {
    const hub = new HubPage(page);
    await hub.open();
    await expect(page.getByRole('group', { name: 'Язык / Language' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'RU', pressed: true })).toBeVisible();
    await expect(page.getByRole('button', { name: 'EN', pressed: false })).toBeVisible();
  });

  test('headings form a clean outline: one h1, then h2/h3', async ({ page }) => {
    const hub = new HubPage(page);
    await hub.open();
    const levels = await page.$$eval('h1,h2,h3,h4,h5,h6', (hs) => hs.filter((h) => (h as HTMLElement).offsetParent !== null).map((h) => Number(h.tagName[1])));
    expect(levels[0]).toBe(1);
    expect(levels.filter((l) => l === 1)).toHaveLength(1);
    for (let i = 1; i < levels.length; i++) expect(levels[i] - levels[i - 1], `heading jump at #${i}`).toBeLessThanOrEqual(1);
  });

  test('the calendar list is a labelled region with link cards', async ({ page }) => {
    const hub = new HubPage(page);
    await hub.open();
    if ((await release()).nextHub) {
      // the next main page (god/hub-next, production since its release): one region a section, named by its heading
      const heads = await page.locator('#rows section.row:visible > h2').allInnerTexts();
      expect(heads.length, 'at least one section of calendars').toBeGreaterThan(0);
      for (const name of heads) await expect(page.getByRole('region', { name: name.trim(), exact: true }), name).toBeVisible();
      await expect(page.locator('#rows').getByRole('link', { name: /Год с собой/ })).toBeVisible();
      return;
    }
    const region = page.getByRole('region', { name: 'Календари' });
    await expect(region.getByRole('link')).toHaveCount(4); // with «Офлайн-субботы» since 15d8711
    await expect(region.getByRole('link', { name: /Год с собой/ })).toBeVisible();
  });

  test('decorative and informative images are marked correctly', async ({ page }) => {
    const hub = new HubPage(page);
    await hub.open();
    await expect(hub.avatar).toHaveAttribute('alt', '');
    await expect(page.getByRole('img', { name: /Слово дня/ })).toBeVisible();
    const unlabelledSvgs = await page.$$eval('svg', (s) => s.filter((x) => x.getAttribute('aria-hidden') !== 'true' && !x.getAttribute('role') && !x.closest('[aria-hidden="true"]') && !x.closest('a,button')).length);
    expect(unlabelledSvgs).toBe(0);
  });

  test('copy buttons are real buttons with readable names', async ({ page }) => {
    const hub = new HubPage(page);
    await hub.open();
    await expect(page.getByRole('button', { name: 'Скопировать' })).toHaveCount(3);
  });

  test('focus is visible on keyboard navigation', async ({ page, browserName }) => {
    test.skip(browserName === 'webkit', 'Safari does not move focus to links with Tab by default');
    const hub = new HubPage(page);
    await hub.open();
    await page.keyboard.press('Tab');
    const outline = await page.evaluate(() => {
      const el = document.activeElement as HTMLElement;
      const cs = getComputedStyle(el);
      return { tag: el.tagName, outline: cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) > 0, shadow: cs.boxShadow !== 'none' };
    });
    expect(outline.tag).not.toBe('BODY');
    expect(outline.outline || outline.shadow).toBe(true);
  });

  test('the tab order starts with the language switch, then the calendars', async ({ page, browserName }) => {
    test.skip(browserName === 'webkit', 'Safari does not move focus to links with Tab by default');
    const hub = new HubPage(page);
    await hub.open();
    const order: string[] = [];
    for (let i = 0; i < 5; i++) {
      await page.keyboard.press('Tab');
      order.push(await page.evaluate(() => (document.activeElement as HTMLElement).id || (document.activeElement as HTMLElement).textContent!.trim().slice(0, 12)));
    }
    expect(order.slice(0, 5)).toEqual(['RU', 'EN', 'cItogi', 'aGod', 'aSlovo']);
  });

  test('touch targets are at least 24×24 px', async ({ page }) => {
    const hub = new HubPage(page);
    await hub.open();
    expect(await smallTapTargets(page, 'main')).toEqual([]);
  });

});
