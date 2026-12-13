import { test, expect } from '@playwright/test'; // HTTP only: no browser page needed
import { BASE_URL, PROD_ORIGIN, RUN_SPOILER_GUARDED } from '../../src/config/env';
import { unscramble } from '../../src/utils/crypto';
import { htmlLang, link, meta, swConst, swFiles, title, parity, namedFunctions } from '../../src/utils/html';
import { release } from '../../src/utils/release';
import { expectBasics, expectImage, expectManifest, expectSocialTags, onTarget } from '../../src/utils/static-checks';
import { releasedStand } from '../../src/utils/upgrade';

const get = async (request: import('@playwright/test').APIRequestContext, path: string) => {
  const res = await request.get(path);
  expect(res.status(), path).toBe(200);
  return res.text();
};

const MANIFESTS = [
  ['manifest.webmanifest', 'ru', 'icon-192.png'],
  ['manifest-en.webmanifest', 'en', 'icon-192.png'],
  ['manifest-neon.webmanifest', 'ru', 'icon-neon-192.png'],
  ['manifest-neon-en.webmanifest', 'en', 'icon-neon-192.png'],
  ['manifest-glass.webmanifest', 'ru', 'icon-glass-192.png'],
  ['manifest-glass-en.webmanifest', 'en', 'icon-glass-192.png'],
] as const;

test.describe('Слово дня · static checks @seo @pwa', () => {
  test('page basics and social preview', async ({ request }) => {
    const html = await get(request, '/slovo-dnya/');
    expectBasics(html);
    expect(htmlLang(html)).toBe('ru');
    expect(title(html)).toBe('Слово дня · 2027');
    expect(meta(html, 'viewport')).toContain('viewport-fit=cover');
    for (const k of ['og:title', 'og:description', 'og:type', 'og:image', 'twitter:card']) expect(meta(html, k), k).toBeTruthy();
    expect(meta(html, 'og:title')).toBe('Слово дня · 2027');
    await expectImage(request, onTarget(meta(html, 'og:image')!, BASE_URL), { type: 'png', width: 1200, height: 627 });
  });

  // site a8741a9 (stand only, Dasha 19:51): the line about the calendar, also shown by a Telegram link preview
  test('stand: the description says «…с вдохновляющей фразой и милой иллюстрацией.» (og tags live on the real page)', async ({ request }) => {
    const html = await get(request, '/test/slovo-dnya/');
    const line = 'Отрывной календарь на 2027 год: каждый день новый листок с вдохновляющей фразой и милой иллюстрацией.';
    expect(meta(html, 'description')).toBe(line);
  });

  test('the social preview has og:url and the image size and description (fixed 7 Dec 2026)', async ({ request }) => {
    const html = await get(request, '/slovo-dnya/');
    expectSocialTags(html, { url: `${PROD_ORIGIN}/slovo-dnya/` });
  });

  for (const [file, lang, icon] of MANIFESTS) {
    test(`${file} is valid and uses ${icon}`, async ({ request }) => {
      const m = await expectManifest(request, `${BASE_URL}/slovo-dnya/${file}`);
      if (m.lang) expect(m.lang).toBe(lang);
      expect(m.icons.some((i: { src: string }) => i.src.includes(icon.replace('-192.png', '')))).toBe(true);
    });
  }

  test('self-hosted fonts (no third party) are all reachable', async ({ request }) => {
    const html = await get(request, '/slovo-dnya/');
    expect(html).not.toContain('fonts.googleapis.com');
    const fonts = [...html.matchAll(/url\((fonts\/[^)]+\.woff2)\)/g)].map((m) => m[1]);
    expect(fonts.length).toBeGreaterThanOrEqual(10);
    for (const f of new Set(fonts)) {
      const res = await request.get(`${BASE_URL}/slovo-dnya/${f}`);
      expect(res.status(), f).toBe(200);
      expect((await res.body()).subarray(0, 4).toString()).toBe('wOF2');
    }
  });

  test('the service worker caches under "slovo-" and precaches files that exist', async ({ request }) => {
    const sw = await get(request, '/slovo-dnya/sw.js');
    expect(swConst(sw, 'CACHE')).toMatch(/^slovo-v\d+$/);
    // the release with the next main page also brings Б-56 and Б-60 (stand c68fc48, 7f757dc): cache slovo-v16 or later,
    // so visitors get the new page (src/utils/release.ts; production was on slovo-v14 before it)
    const v = Number(swConst(sw, 'CACHE')?.replace('slovo-v', ''));
    expect(v, 'the cache version').toBeGreaterThanOrEqual((await release()).nextHub ? 16 : 14);
    expect(sw).toMatch(/startsWith\(['"]slovo-['"]\)/);
    const files = swFiles(sw);
    expect(files).toEqual(expect.arrayContaining(MANIFESTS.map(([f]) => `./${f}`)));
    for (const f of files) expect((await request.get(new URL(f, `${BASE_URL}/slovo-dnya/`).toString())).status(), f).toBe(200);
  });

  test('home-screen icons exist for every style', async ({ request }) => {
    for (const s of ['', '-neon', '-glass']) {
      await expectImage(request, `${BASE_URL}/slovo-dnya/apple-touch-icon${s}.png`, { type: 'png', square: true });
      await expectImage(request, `${BASE_URL}/slovo-dnya/icon${s}-192.png`, { type: 'png', width: 192, height: 192 });
      await expectImage(request, `${BASE_URL}/slovo-dnya/icon${s}-512.png`, { type: 'png', width: 512, height: 512 });
    }
  });

  test('the stand is hidden from search engines and uses its own cache', async ({ request }) => {
    const html = await get(request, '/test/slovo-dnya/');
    expect(meta(html, 'robots')).toMatch(/noindex/);
    expect(swConst(await get(request, '/test/slovo-dnya/sw.js'), 'CACHE')).toMatch(/^test-slovo-v\d+$/);
  });

  test.describe('content integrity @spoiler-guarded', () => {
    test.skip(!RUN_SPOILER_GUARDED, 'decodes secret content: runs only in CI or with SPOILER_GUARDED=1');

    for (const path of ['/slovo-dnya/', '/test/slovo-dnya/']) {
      test(`${path}: every sheet decodes in both languages and has a known picture and colour (nothing printed)`, async ({ request }) => {
        const html = await get(request, path);
        const raw = JSON.parse(/const RAW=(\[.*?\]);/s.exec(html)![1]) as [string, string, string, string][];
        const app = /APP=TEST\?'slovo-test':'([^']+)'/.exec(html)?.[1] ?? 'slovo-2027';
        const pics = new Set([...html.matchAll(/^([a-z]+):\(A,S\)=>/gm)].map((m) => m[1]));
        const colours = new Set([...(/const COL=\{(.*?)\};/s.exec(html)?.[1] ?? '').matchAll(/(\w+):\{acc/g)].map((m) => m[1]));
        expect(raw.length, 'number of sheets').toBe(path.startsWith('/test/') ? 31 : 365); // the stand holds January only
        let broken = 0, unknownPic = 0, unknownColour = 0, badBg = 0;
        raw.forEach(([pic, col, bg, b64], i) => {
          if (!pics.has(pic)) unknownPic++;
          if (!colours.has(col)) unknownColour++;
          if (!['c', 'l'].includes(bg)) badBg++;
          try {
            const a = unscramble(app, i, b64) as string[];
            if (!Array.isArray(a) || a.length !== 6 || !String(a[1]).trim() || !String(a[4]).trim()) broken++;
          } catch {
            broken++;
          }
        });
        expect({ broken, unknownPic, unknownColour, badBg }).toEqual({ broken: 0, unknownPic: 0, unknownColour: 0, badBg: 0 });
      });
    }
  });
});

/**
 * Stand ↔ production parity (Dasha, 8 Dec 2026): both pages run the same code, apart from the stand's own helpers
 * (['F']). A function whose code differs is a change waiting for its release: listed by name in the report,
 * never as code. Production must never have code the stand lacks (stand first, then production).
 */
test('Слово дня: the stand and production run the same code; what waits for its release is listed by name @parity', async ({ request }) => {
  const [prodHtml, standHtml] = await Promise.all(['/slovo-dnya/', '/test/slovo-dnya/'].map(async (path) => {
    const res = await request.get(path);
    expect(res.status(), path).toBe(200);
    return res.text();
  }));
  const r = parity(prodHtml, standHtml, ['F']);
  // a function the released stand had and the stand has dropped since is a removal waiting for its release (e801059: #favn)
  const released = namedFunctions((await releasedStand('slovo-dnya')).html);
  const removed = r.prodOnly.filter((n) => released.has(n));
  test.info().annotations.push({ type: 'waits-for-release', description: [...r.differ, ...r.standOnly.map((n) => `${n} (new)`), ...removed.map((n) => `${n} (removed)`)].join(', ') || '—' });
  expect(r.prodOnly.filter((n) => !removed.includes(n)), 'functions production has and the stand does not, and never had').toEqual([]);
});

test('Слово дня: production carries nothing from the stand (links, badge, storage prefix, stand helpers, noindex) @parity', async ({ request }) => {
  for (const path of ['/slovo-dnya/', '/slovo-dnya/sw.js']) {
    const res = await request.get(path);
    expect(res.status(), path).toBe(200);
    const body = await res.text();
    expect(body.includes('/test/'), `${path}: a link to the stands`).toBe(false);
    expect(/Тестовый стенд|Test stand/.test(body), `${path}: the stand badge`).toBe(false);
    expect(/['"]test:['"]/.test(body), `${path}: the stands' storage prefix`).toBe(false);
    expect(/<meta[^>]+noindex/i.test(body), `${path}: noindex`).toBe(false);
    const fns = namedFunctions(body);
    for (const helper of ['F']) expect(fns.has(helper), `${path}: the stand helper ${helper}()`).toBe(false);
  }
});

test('Слово дня: a new service worker takes over at once and cleans only its own old caches @pwa', async ({ request }) => {
  for (const [path, prefix] of [['/slovo-dnya/sw.js', 'slovo-'], ['/test/slovo-dnya/sw.js', 'test-slovo-']] as const) {
    const res = await request.get(path);
    expect(res.status(), path).toBe(200);
    const js = await res.text();
    expect(js, `${path}: skipWaiting on install`).toMatch(/skipWaiting\(\)/);
    expect(js, `${path}: clients.claim on activate`).toMatch(/clients\.claim\(\)/);
    expect(js, `${path}: old caches of its own prefix are deleted`).toContain(`startsWith('${prefix}')`);
    expect(js, `${path}: a cache name of its own prefix`).toMatch(new RegExp(`const CACHE ?= ?'${prefix}v\\d+'`));
  }
});

