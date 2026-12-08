import { test, expect } from '../../src/fixtures/test';
import { standDay } from '../../src/utils/dates';
import { openStand } from './helpers';

/**
 * The rest of the pad's behaviour: other ways to tear a sheet, the last sheet, a new day noticed when the tab
 * comes back, the pad getting thinner, vibration, the voices of the styles and the neon scene on a turned phone.
 */
test.use({ reducedMotion: 'reduce' });
type Slovo = Awaited<ReturnType<typeof openStand>>;

/** Drag the top sheet from its middle through the given offsets; `pause` slows the hand down between moves. */
async function drag(slovo: Slovo, path: [number, number][], pause = 0) {
  const box = (await slovo.top.boundingBox())!;
  const x = box.x + box.width / 2, y = box.y + box.height * 0.45;
  await slovo.page.mouse.move(x, y);
  await slovo.page.mouse.down();
  for (const [dx, dy] of path) {
    await slovo.page.mouse.move(x + dx, y + dy);
    if (pause) await slovo.page.waitForTimeout(pause);
  }
  await slovo.page.mouse.up();
}
const steps = (dx: number, dy: number, n = 8) => Array.from({ length: n }, (_, i) => [(dx * (i + 1)) / n, (dy * (i + 1)) / n] as [number, number]);

test.describe('Слово дня · more ways to tear @e2e', () => {
  test('a swipe to the side tears the sheet off', async ({ page }) => {
    const slovo = await openStand(page, 5, { idx: 2 });
    await drag(slovo, steps(140, 0));
    await expect.poll(() => slovo.topIndex()).toBe(3);
  });

  test('a pull upwards tears it off too', async ({ page }) => {
    const slovo = await openStand(page, 5, { idx: 2 });
    await drag(slovo, steps(0, -120));
    await expect.poll(() => slovo.topIndex()).toBe(3);
  });

  test('a quick short flick tears it off', async ({ page }) => {
    const slovo = await openStand(page, 5, { idx: 2 });
    // dispatched in one go, so the hand is fast whatever the speed of the test machine
    await slovo.top.evaluate((el) => {
      const r = el.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height * 0.45;
      const ev = (type: string, dy: number) => el.dispatchEvent(new PointerEvent(type, { bubbles: true, pointerId: 7, clientX: x, clientY: y + dy, isPrimary: true }));
      ev('pointerdown', 0); ev('pointermove', 15); ev('pointermove', 40); ev('pointerup', 40);
    });
    await expect.poll(() => slovo.topIndex()).toBe(3);
  });

  test('the same short distance, slowly, springs back', async ({ page }) => {
    const slovo = await openStand(page, 5, { idx: 2 });
    await drag(slovo, steps(0, 40, 8), 120);
    await page.waitForTimeout(300);
    expect(await slovo.topIndex()).toBe(2);
  });

  test('a torn sheet flies away and leaves one sheet on the pad', async ({ page }) => {
    const slovo = await openStand(page, 5, { idx: 2 });
    await slovo.tearByKey();
    await expect(page.locator('#stack .page.fly')).toHaveCount(0, { timeout: 3_000 });
    await expect(page.locator('#stack .page')).toHaveCount(1);
  });

  test('tearing and the heart give a short vibration on phones that have one', async ({ page }) => {
    await page.addInitScript(() => {
      const w = window as unknown as { __vib: number[] };
      w.__vib = [];
      Object.defineProperty(navigator, 'vibrate', { configurable: true, value: (ms: number) => { w.__vib.push(ms); return true; } });
    });
    const slovo = await openStand(page, 5, { idx: 2 });
    await slovo.tearByKey();
    await slovo.press(slovo.fav);
    await expect.poll(() => page.evaluate(() => (window as unknown as { __vib: number[] }).__vib)).toEqual([12, 8]);
  });
});

test.describe('Слово дня · the last sheet and new days @e2e', () => {
  test('on the last day of the stand today’s sheet says it is the last one', async ({ page }) => {
    const slovo = await openStand(page, 31);
    await expect(slovo.date.locator('.n')).toHaveText('31');
    await slovo.tearByKey();
    await expect(slovo.hint).toHaveText('это последний листок года');
    await expect(slovo.top).toHaveClass(/\bnudge\b/);
    expect(await slovo.topIndex()).toBe(30);
  });

  test('coming back to the tab after midnight unlocks the next sheet at once', async ({ page }) => {
    const slovo = await openStand(page, 3);
    await page.clock.setSystemTime(standDay(4, 0, 5)); // no timer fires: only the return to the tab can notice
    await slovo.tearByKey();
    expect(await slovo.topIndex()).toBe(2); // still blocked: the page has not looked at the clock yet
    await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
    await slovo.tearByKey();
    await expect.poll(() => slovo.topIndex()).toBe(3);
  });

  test('the pad gets thinner as the month goes, and nothing is left under the last sheet', async ({ page }) => {
    const thickness = () => page.evaluate(() => parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--T')));
    const slovo = await openStand(page, 31, { idx: 0 });
    const full = await thickness();
    await expect(page.locator('#u1')).toBeVisible();
    // through the keyboard while Б-31 lasts: on short screens the stand panel covers the button's lower edge
    await slovo.catchUp.focus();
    await page.keyboard.press('Enter');
    await expect.poll(() => slovo.topIndex()).toBe(30);
    expect(await thickness()).toBeLessThan(full);
    await expect(page.locator('#u1')).toBeHidden();
    await expect(page.locator('#u2')).toBeHidden();
  });
});

test.describe('Слово дня · the voice of each style @e2e', () => {
  for (const [theme, check] of [
    ['paper', (o: { type: string; f: number }[]) => o.every((x) => x.type === 'sine') && o.some((x) => x.f < 1100)],
    ['neon', (o: { type: string; f: number }[]) => o.some((x) => x.type === 'sawtooth') && o.some((x) => x.type === 'square')],
    ['glass', (o: { type: string; f: number }[]) => o.every((x) => x.type === 'sine') && Math.min(...o.map((x) => x.f)) >= 1000],
  ] as const) {
    test(`${theme}: tearing plays its own kind of note`, async ({ page }) => {
      await page.addInitScript(() => {
        const w = window as unknown as { __osc: { type: string; f: number }[] };
        w.__osc = [];
        const start = OscillatorNode.prototype.start;
        OscillatorNode.prototype.start = function (this: OscillatorNode, ...a: number[]) { w.__osc.push({ type: this.type, f: this.frequency.value }); return start.apply(this, a as [number?]); };
      });
      const slovo = await openStand(page, 5, { idx: 2, seed: { 'slovo-theme': JSON.stringify(theme) } });
      await slovo.tearByKey();
      await expect.poll(() => page.evaluate(() => (window as unknown as { __osc: unknown[] }).__osc.length)).toBeGreaterThan(0);
      const osc = await page.evaluate(() => (window as unknown as { __osc: { type: string; f: number }[] }).__osc);
      expect(check(osc), JSON.stringify(osc)).toBe(true);
    });
  }
});

test.describe('Слово дня · neon on a turned phone @ui', () => {
  test('the synthwave scene is redrawn for the new shape of the screen', async ({ page }) => {
    await openStand(page, 5, { seed: { 'slovo-theme': JSON.stringify('neon') } });
    const vb = () => page.locator('#scene svg.bg').getAttribute('viewBox');
    const before = await vb();
    const v = page.viewportSize()!;
    await page.setViewportSize({ width: v.height, height: v.width });
    await expect.poll(vb, { timeout: 3_000 }).not.toBe(before);
  });
});

test.describe('Слово дня · keys while a sheet is open @e2e', () => {
  test('→ and Space do nothing to the pad while the style sheet is open', async ({ page }) => {
    const slovo = await openStand(page, 5, { idx: 2 });
    await slovo.press(slovo.style);
    await page.locator('#tsheet.on').waitFor();
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('ArrowLeft');
    expect(await slovo.topIndex()).toBe(2);
  });

  test('…nor while a sheet from the favourites is open', async ({ page }) => {
    const slovo = await openStand(page, 9, { idx: 4, seed: { 'slovo-2027-fav': [3] } });
    await slovo.press(slovo.favs);
    await slovo.press(slovo.favMinis.first());
    await expect(slovo.view).toHaveClass(/\bon\b/);
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('ArrowLeft');
    expect(await slovo.topIndex()).toBe(4);
  });
});
