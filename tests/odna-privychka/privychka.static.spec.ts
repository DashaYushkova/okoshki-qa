import { test, expect } from '@playwright/test'; // HTTP only: no browser page needed
import { BASE_URL } from '../../src/config/env';
import { htmlLang, link, meta, swConst, swFiles } from '../../src/utils/html';
import { expectManifest } from '../../src/utils/static-checks';

/** «Одна привычка» (One Habit) stand, site 40caa4a: HTTP checks. The real calendar does not exist yet. */
const BASE = '/test/odna-privychka/';
const get = async (request: import('@playwright/test').APIRequestContext, path: string) => {
  const res = await request.get(path);
  expect(res.status(), path).toBe(200);
  return res.text();
};

test.describe('Одна привычка · stand static checks @seo @pwa', () => {
  test('the stand is not indexed, is in Russian and installable in both languages', async ({ request }) => {
    const html = await get(request, BASE);
    expect(meta(html, 'robots')).toMatch(/noindex/);
    expect(htmlLang(html)).toBe('ru');
    expect(link(html, 'manifest')).toBe('manifest.webmanifest');
    await expectManifest(request, `${BASE_URL}${BASE}manifest.webmanifest`);
    await expectManifest(request, `${BASE_URL}${BASE}manifest-en.webmanifest`);
  });

  test('fonts are self-hosted, nothing from Google Fonts or other sites', async ({ request }) => {
    const html = await get(request, BASE);
    expect(html).not.toContain('fonts.googleapis.com');
    const fonts = [...new Set([...html.matchAll(/url\((?:'|")?(fonts\/[^)'"]+\.woff2)/g)].map((m) => m[1]))];
    expect(fonts.length).toBeGreaterThan(0);
    for (const f of fonts) expect((await request.get(`${BASE_URL}${BASE}${f}`)).status(), f).toBe(200);
    const external = [...html.matchAll(/(?:src|href)="(https?:\/\/[^"]+)"/g)].map((m) => m[1]);
    expect(external).toEqual([]);
  });

  // site 77f8c6e: one font for the start, the camellia and the crystal; Manrope, Montserrat and Zen are gone.
  // site 9ab1584: the tamagotchi is all Pixelify Sans (Cyrillic from the patched pixelify-sans-fix-cyrillic-*), Nunito is gone
  test('only Cormorant Garamond and Pixelify Sans are declared and precached', async ({ request }) => {
    const html = await get(request, BASE);
    const families = [...new Set([...html.matchAll(/@font-face\s*\{[^}]*font-family:\s*['"]?([^;'"]+)/g)].map((m) => m[1].trim()))].sort();
    expect(families).toEqual(['Cormorant Garamond', 'Pixelify Sans']);
    const sw = await get(request, `${BASE}sw.js`);
    const fontFiles = swFiles(sw).filter((f) => f.includes('fonts/'));
    expect(fontFiles.length).toBeGreaterThan(0);
    for (const f of fontFiles) expect(f).toMatch(/fonts\/(cormorant-garamond|pixelify-sans)-/);
    // the Cyrillic Pixelify Sans is the patched one, in every weight the page uses
    for (const w of [400, 500, 600]) expect(html).toContain(`fonts/pixelify-sans-fix-cyrillic-${w}-normal.woff2`);
    expect(html).not.toMatch(/fonts\/pixelify-sans-cyrillic-/);
  });

  test('the stand’s service worker has its own cache and every file it precaches exists', async ({ request }) => {
    const sw = await get(request, `${BASE}sw.js`);
    expect(swConst(sw, 'CACHE')).toMatch(/^test-privychka-v\d+$/);
    const files = swFiles(sw);
    expect(files).toContain('./');
    for (const f of files) expect((await request.get(`${BASE_URL}${BASE}${f.replace(/^\.\//, '')}`)).status(), f).toBe(200);
    // cleans up only its own old caches
    expect(sw).toMatch(/startsWith\('test-privychka-'\)/);
  });

  test('the placeholders are the only window texts on the stand', async ({ request }) => {
    const html = await get(request, BASE);
    const c = /const C = (\[[\s\S]*?\]);/.exec(html)?.[1];
    expect(c, 'the content array').toBeTruthy();
    const arr = JSON.parse(c!) as { ru: { m: string; t: string; q?: boolean }; en: { m: string; t: string; q?: boolean } }[];
    expect(arr).toHaveLength(25);
    // site c5e3c61: placeholder windows 3, 10 and 17 ask a question (q), so they get an answer field
    const asks = [3, 10, 17];
    arr.forEach((x, i) => {
      const n = i + 1;
      if (asks.includes(n)) {
        expect(x.ru).toEqual({ m: `Послание ${n}`, t: `Задание ${n} с вопросом: где и во сколько?`, q: true });
        expect(x.en).toEqual({ m: `Message ${n}`, t: `Task ${n} with a question: where and when?`, q: true });
      } else {
        expect(x.ru).toEqual({ m: `Послание ${n}`, t: `Задание ${n}` });
        expect(x.en).toEqual({ m: `Message ${n}`, t: `Task ${n}` });
      }
    });
  });
});
