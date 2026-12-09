import { test, expect } from '../../src/fixtures/test';
import { openStand } from './helpers';

/**
 * The rest of what a person can do with «Слово дня» (audit of 8 Dec 2026, Dasha: «покрой все возможные
 * взаимодействия юзера»): closing every sheet each way, a drag the browser cancels, tearing with motion on.
 */
test.describe('Слово дня · closing the sheets every way @e2e', () => {
  test.use({ reducedMotion: 'reduce' });

  test('a sheet opened from the favourites closes with its backdrop and the list stays open', async ({ page }) => {
    const slovo = await openStand(page, 5, { seed: { 'slovo-2027-fav': [1] } });
    await slovo.press(slovo.favs);
    await slovo.press(slovo.favMinis.first());
    await expect(slovo.view).toHaveClass(/\bon\b/);
    await slovo.press(page.locator('#view .bg'), { position: { x: 5, y: 5 } });
    await expect(slovo.view).not.toHaveClass(/\bon\b/);
    await expect(slovo.favSheet).toHaveClass(/\bon\b/);
  });

  test('the style sheet closes with its backdrop, keeping the style', async ({ page }) => {
    const slovo = await openStand(page, 5);
    const before = await page.evaluate(() => document.body.className);
    await slovo.press(slovo.style);
    await expect(slovo.styleSheet).toHaveClass(/\bon\b/);
    await slovo.press(page.locator('#tsheet .bg'), { position: { x: 5, y: 5 } });
    await expect(slovo.styleSheet).not.toHaveClass(/\bon\b/);
    expect(await page.evaluate(() => document.body.className)).toBe(before);
  });

  test('after closing a sheet the pad tears again with the keyboard', async ({ page }) => {
    const slovo = await openStand(page, 5, { idx: 2 });
    await slovo.press(slovo.favs);
    await slovo.press(slovo.favClose);
    await expect(slovo.favSheet).not.toHaveClass(/\bon\b/);
    await page.locator('body').click({ position: { x: 2, y: 2 } });
    await slovo.tearByKey();
    await expect(slovo.date.locator('.n')).toHaveText('4');
  });

  // Б-28 (fixed on the stand 8–9 Dec 2026, site 00ef1fc): Escape presses the close button of the topmost open layer
  for (const [name, open, sheet, back] of [
    ['the favourites', async (s: Awaited<ReturnType<typeof openStand>>) => { await s.press(s.favs); }, '#sheet', '#favs'],
    ['the style sheet', async (s: Awaited<ReturnType<typeof openStand>>) => { await s.press(s.style); }, '#tsheet', '#thm'],
  ] as const) {
    test(`Escape closes ${name} and gives the focus back to the button that opened it (Б-28)`, async ({ page }) => {
      const slovo = await openStand(page, 5, { seed: { 'slovo-2027-fav': [1] } });
      await open(slovo);
      await expect(page.locator(sheet)).toHaveClass(/\bon\b/);
      await page.keyboard.press('Escape');
      await expect(page.locator(sheet)).not.toHaveClass(/\bon\b/);
      await expect(page.locator(back)).toBeFocused();
      await expect(page.locator('[inert]')).toHaveCount(0);
    });
  }

  test('Escape on a sheet opened from the favourites goes back to the favourites, a second Escape closes them (Б-28)', async ({ page }) => {
    const slovo = await openStand(page, 5, { seed: { 'slovo-2027-fav': [1, 3] } });
    await slovo.press(slovo.favs);
    await slovo.press(slovo.favMinis.first());
    await expect(page.locator('#view')).toHaveClass(/\bon\b/);
    await page.keyboard.press('Escape');
    await expect(page.locator('#view')).not.toHaveClass(/\bon\b/);
    await expect(slovo.favSheet).toHaveClass(/\bon\b/);
    await expect(slovo.favMinis.first()).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(slovo.favSheet).not.toHaveClass(/\bon\b/);
    await expect(slovo.favs).toBeFocused();
    await expect(page.locator('[inert]')).toHaveCount(0);
  });

  test('Escape with nothing open changes nothing: the sheet stays, no favourite, no sheet opens (Б-28)', async ({ page }) => {
    const slovo = await openStand(page, 5, { idx: 2 });
    await page.locator('body').click({ position: { x: 2, y: 2 } });
    await page.keyboard.press('Escape');
    await page.keyboard.press('Escape');
    await expect(slovo.date.locator('.n')).toHaveText('3');
    await expect(page.locator('#sheet.on, #view.on, #tsheet.on')).toHaveCount(0);
    expect(await page.evaluate(() => localStorage.getItem('test:slovo-2027-fav'))).toBeNull();
  });

  test('after Escape the pad tears again with the keyboard (Б-28)', async ({ page }) => {
    const slovo = await openStand(page, 5, { idx: 2 });
    await slovo.press(slovo.style);
    await page.keyboard.press('Escape');
    await page.locator('body').click({ position: { x: 2, y: 2 } });
    await slovo.tearByKey();
    await expect(slovo.date.locator('.n')).toHaveText('4');
  });
});

test.describe('Слово дня · a drag the browser cancels @e2e', () => {
  test.use({ reducedMotion: 'reduce' });
  /** Drive the top sheet with synthetic pointer events: down, moves down to `to` px, then `last` ('up' / 'cancel' / none). */
  const drag = (page: import('@playwright/test').Page, to: number, last: 'pointerup' | 'pointercancel' | null) =>
    page.evaluate(([to, last]) => {
      const el = document.querySelector('#stack .page:not(.fly)') as HTMLElement;
      const r = el.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height * 0.45;
      const ev = (type: string, dy: number) => el.dispatchEvent(new PointerEvent(type, { bubbles: true, pointerId: 7, pointerType: 'touch', isPrimary: true, clientX: x, clientY: y + dy }));
      ev('pointerdown', 0);
      for (let i = 1; i <= 4; i++) ev('pointermove', (to * i) / 4);
      if (last) ev(last, to);
    }, [to, last] as const);

  test('a pull past about 75 px tears the sheet without waiting for the finger to lift', async ({ page }) => {
    const slovo = await openStand(page, 5, { idx: 2 });
    await drag(page, 110, null);
    await expect(slovo.date.locator('.n')).toHaveText('4');
  });

  test('a cancelled touch after a tiny move puts the sheet back', async ({ page }) => {
    const slovo = await openStand(page, 5, { idx: 2 });
    await drag(page, 16, 'pointercancel');
    await expect(slovo.date.locator('.n')).toHaveText('3');
    await expect(slovo.top).toHaveCount(1);
  });

  test('a cancelled touch after a longer pull counts as a flick and tears (phones cancel fast flicks)', async ({ page }) => {
    const slovo = await openStand(page, 5, { idx: 2 });
    await drag(page, 40, 'pointercancel');
    await expect(slovo.date.locator('.n')).toHaveText('4');
  });

  test('the same 40 px released slowly springs back instead', async ({ page }) => {
    const slovo = await openStand(page, 5, { idx: 2 });
    await page.evaluate(async () => {
      const el = document.querySelector('#stack .page:not(.fly)') as HTMLElement;
      const r = el.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height * 0.45;
      const ev = (type: string, dy: number) => el.dispatchEvent(new PointerEvent(type, { bubbles: true, pointerId: 7, pointerType: 'touch', isPrimary: true, clientX: x, clientY: y + dy }));
      ev('pointerdown', 0);
      for (let i = 1; i <= 4; i++) { await new Promise((f) => setTimeout(f, 120)); ev('pointermove', i * 10); }
      await new Promise((f) => setTimeout(f, 200));
      ev('pointerup', 40);
    });
    await expect(slovo.date.locator('.n')).toHaveText('3');
  });
});

test.describe('Слово дня · with motion on @e2e', () => {
  test.use({ reducedMotion: 'no-preference' });

  test('the torn sheet flies away and the next one is ready', async ({ page }) => {
    const slovo = await openStand(page, 5, { idx: 2 });
    await slovo.tearByDrag();
    await expect(slovo.date.locator('.n')).toHaveText('4');
    await expect(page.locator('#stack .page.fly')).toHaveCount(0, { timeout: 5000 });
    await expect(slovo.top).toHaveCount(1);
  });

  test('a short pull springs back with motion too', async ({ page }) => {
    const slovo = await openStand(page, 5, { idx: 2 });
    await slovo.tearByDrag(20);
    await expect(slovo.date.locator('.n')).toHaveText('3');
    await expect(page.locator('#stack .page.fly')).toHaveCount(0);
  });
});
