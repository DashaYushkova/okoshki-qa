import { test, expect } from '@playwright/test'; // HTTP only: no browser page needed
import { IS_LIVE, ITOGI_ORIGINAL_URL, ITOGI_URL, PROD_ITOGI_URL } from '../../src/config/env';
import { htmlLang, link, meta, swConst, swFiles } from '../../src/utils/html';
import { expectBasics, expectManifest } from '../../src/utils/static-checks';
import { SPOILER_SAFE } from './helpers';

// The page text holds the questions: keep it out of traces, like the browser suite does.
test.use(SPOILER_SAFE);

/** HTTP checks of «Итоги года» (read-only; nothing in the page text is read). */
test.describe('Итоги года · static checks @seo @pwa', () => {
  test('page basics', async ({ request }) => {
    const res = await request.get(ITOGI_URL);
    expect(res.status()).toBe(200);
    const html = await res.text();
    expectBasics(html);
    expect(htmlLang(html)).toBe('ru');
  });

  test('installable', async ({ request }) => {
    const html = await (await request.get(ITOGI_URL)).text();
    await expectManifest(request, new URL(link(html, 'manifest')!, ITOGI_URL).toString());
  });

  test('its service worker caches under its own name and precaches files that exist', async ({ request }) => {
    const sw = await (await request.get(new URL('sw.js', ITOGI_URL).toString())).text();
    expect(swConst(sw, 'CACHE')).toMatch(/^itogi-v\d+$/);
    // bumped with every change of the copy: v6 came with the English version (7 Dec 2026)
    expect(Number(swConst(sw, 'CACHE')!.replace('itogi-v', ''))).toBeGreaterThanOrEqual(6);
    for (const f of swFiles(sw)) expect((await request.get(new URL(f, ITOGI_URL).toString())).status(), f).toBe(200);
  });

  test('the PDF book’s library and fonts are served from the site and precached (8 Dec 2026)', async ({ request }) => {
    const sw = await (await request.get(new URL('sw.js', ITOGI_URL).toString())).text();
    const book = /const BOOK = \[([^\]]*)\]/.exec(sw)?.[1].match(/'([^']+)'/g)?.map((x) => x.slice(1, -1)) ?? [];
    expect(book).toEqual(expect.arrayContaining(['./vendor/jspdf.umd.min.js', './fonts/GolosText-Regular.ttf', './fonts/YesevaOne-Regular.ttf']));
    for (const f of book) {
      const res = await request.get(new URL(f, ITOGI_URL).toString());
      expect(res.status(), f).toBe(200);
      const body = await res.body();
      if (f.endsWith('.ttf')) expect(body.subarray(0, 4).toString('hex'), `${f} is a TrueType font`).toMatch(/^(00010000|74727565)$/);
      else expect(body.toString('utf8', 0, 4000)).toMatch(/jspdf|jsPDF/);
    }
    for (const l of ['fonts/OFL-GolosText.txt', 'fonts/OFL-YesevaOne.txt']) {
      expect((await request.get(new URL(l, ITOGI_URL).toString())).status(), `${l}: the font licence travels with the fonts`).toBe(200);
    }
  });

  test('its service worker clears only its own old caches, never the other calendars’', async ({ request }) => {
    const sw = await (await request.get(new URL('sw.js', ITOGI_URL).toString())).text();
    expect(sw).toMatch(/keys\.filter\(\s*k\s*=>\s*k\.startsWith\('itogi-'\)\s*&&\s*k\s*!==\s*CACHE\s*\)/);
  });

  test('link previews point at okoshki.space/itogi/', async ({ request }) => {
    const html = await (await request.get(ITOGI_URL)).text();
    expect(meta(html, 'og:url')).toBe(PROD_ITOGI_URL);
    expect(meta(html, 'og:image')).toBe(`${PROD_ITOGI_URL}og.png`);
    expect((await request.get(new URL('og.png', ITOGI_URL).toString())).status()).toBe(200);
  });

  test('the original address still answers (frozen, linked from LinkedIn) @live', async ({ request }) => {
    test.skip(!IS_LIVE, 'production only');
    expect((await request.get(ITOGI_ORIGINAL_URL)).status()).toBe(200);
  });
});

test.describe('Итоги · stand /test/itogi/ static checks @seo @pwa', () => {
  const STAND = `${new URL(ITOGI_URL).origin}/test/itogi/`;

  test('kept out of search and not linked from the real hub', async ({ request }) => {
    const html = await (await request.get(STAND)).text();
    expect(meta(html, 'robots')).toMatch(/noindex/);
    expect(await (await request.get(`${new URL(ITOGI_URL).origin}/`)).text()).not.toContain('test/itogi');
  });

  test('its service worker has its own cache name and precaches files that exist', async ({ request }) => {
    const sw = await (await request.get(new URL('sw.js', STAND).toString())).text();
    expect(swConst(sw, 'CACHE')).toMatch(/^test-itogi-v\d+$/);
    for (const f of swFiles(sw)) expect((await request.get(new URL(f, STAND).toString())).status(), f).toBe(200);
  });
});

test('Итоги stand: installs as «Итоги · тест», apart from the real «Итоги» @pwa', async ({ request }) => {
  const origin = new URL(ITOGI_URL).origin;
  const m = await (await request.get(`${origin}/test/itogi/manifest.webmanifest`)).json();
  expect([m.name, m.short_name, m.start_url, m.scope]).toEqual(['Итоги года · тест', 'Итоги · тест', './', './']);
  const real = await (await request.get(new URL('manifest.webmanifest', ITOGI_URL).toString())).json();
  expect([real.name, real.short_name]).toEqual(['Итоги года', 'Итоги']);
});
