import { test, expect } from '../../src/fixtures/test';
import { readStorage } from '../../src/utils/storage';
import { openStand } from './helpers';

/** Three looks — paper, neon (Miami sunset), liquid glass — each with its own icon and sounds. */
const THEMES = [
  { id: 'paper', label: 'Бумага', bodyClass: null, color: '#d9ccbb', manifest: 'manifest.webmanifest', icon: 'icon-192.png', apple: 'apple-touch-icon.png' },
  { id: 'neon', label: 'Неон', bodyClass: 'th-neon', color: '#12052a', manifest: 'manifest-neon.webmanifest', icon: 'icon-neon-192.png', apple: 'apple-touch-icon-neon.png' },
  { id: 'glass', label: 'Стекло', bodyClass: 'th-glass', color: '#eef0fb', manifest: 'manifest-glass.webmanifest', icon: 'icon-glass-192.png', apple: 'apple-touch-icon-glass.png' },
] as const;

test.describe('Слово дня · styles and sound @e2e', () => {
  test.use({ reducedMotion: 'reduce' });

  test('the style sheet offers three looks and marks the current one', async ({ page }) => {
    const slovo = await openStand(page, 5);
    await slovo.press(slovo.style);
    await expect(slovo.styleSheet).toHaveClass(/\bon\b/);
    await expect(slovo.styleSheet.locator('h3')).toHaveText('Стиль');
    await expect(slovo.styleSheet.locator('.topt')).toHaveText(['Бумага', 'Неон', 'Стекло']);
    await expect(slovo.themeOption('paper')).toHaveClass(/\bon\b/);
  });

  for (const t of THEMES) {
    test(`«${t.label}» restyles the page, its icons and install manifest`, async ({ page }) => {
      const slovo = await openStand(page, 5, t.id === 'paper' ? { seed: { 'slovo-theme': JSON.stringify('neon') } } : {});
      await slovo.chooseTheme(t.id);
      await expect(slovo.themeOption(t.id)).toHaveClass(/\bon\b/);
      const cls = await page.evaluate(() => document.body.className);
      if (t.bodyClass) expect(cls).toContain(t.bodyClass);
      else expect(cls).not.toMatch(/th-(neon|glass)/);
      await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute('content', t.color);
      await expect(page.locator('link[rel="manifest"]')).toHaveAttribute('href', t.manifest);
      await expect(page.locator('link[rel="icon"]')).toHaveAttribute('href', t.icon);
      await expect(page.locator('link[rel="apple-touch-icon"]')).toHaveAttribute('href', t.apple);
      expect(await readStorage(page, 'slovo-theme', { stand: true })).toBe(t.id);
    });

    test(`«${t.label}» is remembered after a reload`, async ({ page }) => {
      const slovo = await openStand(page, 5, { seed: { 'slovo-theme': JSON.stringify(t.id) } });
      await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute('content', t.color);
      await slovo.press(slovo.style);
      await expect(slovo.themeOption(t.id)).toHaveClass(/\bon\b/);
    });
  }

  test('neon paints a synthwave scene with two palms', async ({ page }) => {
    const slovo = await openStand(page, 5);
    await slovo.chooseTheme('neon');
    await expect(page.locator('#scene svg.bg')).toHaveCount(1);
    await expect(page.locator('#scene svg.palm')).toHaveCount(2);
  });

  test('glass floats five colour blobs behind the pad', async ({ page }) => {
    const slovo = await openStand(page, 5);
    await slovo.chooseTheme('glass');
    await expect(page.locator('#scene .blob')).toHaveCount(5);
  });

  test('paper has a plain background', async ({ page }) => {
    await openStand(page, 5);
    await expect(page.locator('#scene')).toBeEmpty();
  });

  test('English + neon uses the English neon manifest', async ({ page }) => {
    const slovo = await openStand(page, 5, { lang: 'en' });
    await slovo.chooseTheme('neon');
    await expect(page.locator('link[rel="manifest"]')).toHaveAttribute('href', 'manifest-neon-en.webmanifest');
  });

  test('an unknown stored style falls back to paper', async ({ page }) => {
    await openStand(page, 5, { seed: { 'slovo-theme': JSON.stringify('disco') } });
    await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute('content', '#d9ccbb');
  });

  test('choosing a style keeps the sheet and favourites', async ({ page }) => {
    const slovo = await openStand(page, 5, { idx: 2 });
    await slovo.press(slovo.fav);
    await slovo.chooseTheme('glass');
    await slovo.press(slovo.styleClose);
    expect(await slovo.topIndex()).toBe(2);
    await expect(slovo.favCount).toHaveText('1');
    await expect(slovo.fav).toHaveAttribute('aria-pressed', 'true');
  });

  test('the style sheet closes with its button', async ({ page }) => {
    const slovo = await openStand(page, 5);
    await slovo.press(slovo.style);
    await slovo.press(slovo.styleClose);
    await expect(slovo.styleSheet).not.toHaveClass(/\bon\b/);
  });

  test.describe('sound', () => {
    const countSounds = async (page: import('@playwright/test').Page) => {
      await page.addInitScript(() => {
        const w = window as unknown as { __tones: number };
        w.__tones = 0;
        const AC = (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext);
        if (!AC) return;
        const orig = AC.prototype.createOscillator;
        AC.prototype.createOscillator = function (...a: []) { w.__tones++; return orig.apply(this, a); };
      });
    };

    test('is on by default and tearing plays a tone', async ({ page }) => {
      await countSounds(page);
      const slovo = await openStand(page, 2, { idx: 0 });
      await slovo.tearByKey();
      await expect.poll(() => page.evaluate(() => (window as unknown as { __tones: number }).__tones)).toBeGreaterThan(0);
    });

    test('muting is remembered and silences tearing and hearts', async ({ page }) => {
      await countSounds(page);
      const slovo = await openStand(page, 3, { idx: 0 });
      const iconOn = await slovo.sound.innerHTML();
      await slovo.press(slovo.sound);
      expect(await slovo.sound.innerHTML()).not.toBe(iconOn);
      expect(await readStorage(page, 'slovo-muted', { stand: true })).toBe(true);
      await slovo.tearByKey();
      await slovo.press(slovo.fav);
      expect(await page.evaluate(() => (window as unknown as { __tones: number }).__tones)).toBe(0);
      await slovo.reload();
      expect(await slovo.sound.innerHTML()).not.toBe(iconOn);
    });

    test('a missing Web Audio API never breaks tearing', async ({ page }) => {
      await page.addInitScript(() => {
        // @ts-expect-error simulate an old browser
        delete window.AudioContext;
        // @ts-expect-error simulate an old browser
        delete window.webkitAudioContext;
      });
      const slovo = await openStand(page, 2, { idx: 0 });
      await slovo.tearByKey();
      expect(await slovo.topIndex()).toBe(1);
    });
  });
});
