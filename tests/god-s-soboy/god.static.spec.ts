import { test, expect } from '@playwright/test'; // HTTP only: no browser page needed
import { BASE_URL, PROD_ORIGIN, RUN_SPOILER_GUARDED } from '../../src/config/env';
import { unscramble } from '../../src/utils/crypto';
import { htmlLang, link, meta, swConst, swFiles, title, parity, namedFunctions } from '../../src/utils/html';
import { expectBasics, expectImage, expectManifest, expectSocialTags, onTarget } from '../../src/utils/static-checks';
import { releasedStand } from '../../src/utils/upgrade';

const get = async (request: import('@playwright/test').APIRequestContext, path: string) => {
  const res = await request.get(path);
  expect(res.status(), path).toBe(200);
  return res.text();
};

test.describe('Год с собой · static checks @seo @pwa', () => {
  test('page basics and social preview', async ({ request }) => {
    const html = await get(request, '/god-s-soboy/');
    expectBasics(html);
    expect(htmlLang(html)).toBe('ru');
    expect(title(html)).toBe('Год с собой');
    const og = expectSocialTags(html, { url: `${PROD_ORIGIN}/god-s-soboy/`, title: 'Год с собой' });
    await expectImage(request, onTarget(og, BASE_URL), { type: 'png', width: 1200, height: 627 });
  });

  test('installable: standalone manifests in Russian and English', async ({ request }) => {
    const html = await get(request, '/god-s-soboy/');
    expect(link(html, 'manifest')).toBe('manifest.webmanifest');
    expect(meta(html, 'apple-mobile-web-app-capable')).toBe('yes');
    await expectManifest(request, `${BASE_URL}/god-s-soboy/manifest.webmanifest`, { lang: 'ru', name: 'Год с собой', display: 'standalone' });
    const en = await expectManifest(request, `${BASE_URL}/god-s-soboy/manifest-en.webmanifest`, { lang: 'en', name: 'A Year With Yourself', display: 'standalone' });
    expect(en.start_url).toBe('./?lang=en');
  });

  test('the service worker caches under its own "god-" prefix and only cleans that prefix', async ({ request }) => {
    const sw = await get(request, '/god-s-soboy/sw.js');
    expect(swConst(sw, 'CACHE')).toMatch(/^god-v\d+$/);
    expect(sw).toContain("k.startsWith('god-')");
    expect(sw).toMatch(/fonts\.googleapis\.com/);
  });

  test('every precached file exists', async ({ request }) => {
    const sw = await get(request, '/god-s-soboy/sw.js');
    const files = swFiles(sw);
    expect(files.length).toBeGreaterThanOrEqual(5);
    for (const f of files) expect((await request.get(new URL(f, `${BASE_URL}/god-s-soboy/`).toString())).status(), f).toBe(200);
  });

  test('the English share page has its own preview', async ({ request }) => {
    const html = await get(request, '/god-s-soboy/en/');
    expect(htmlLang(html)).toBe('en');
    const og = expectSocialTags(html, { url: `${PROD_ORIGIN}/god-s-soboy/en/` });
    expect(meta(html, 'og:description')).not.toMatch(/[А-Яа-я]/);
    await expectImage(request, onTarget(og, BASE_URL), { type: 'png', width: 1200, height: 627 });
  });

  test('the stand is hidden from search engines and has its own manifest and cache', async ({ request }) => {
    const html = await get(request, '/test/god-s-soboy/');
    expect(meta(html, 'robots')).toMatch(/noindex/);
    expect(meta(html, 'og:url')).toBeUndefined();
    const m = await expectManifest(request, `${BASE_URL}/test/god-s-soboy/manifest.webmanifest`);
    expect(m.name).toMatch(/тест/);
    expect(swConst(await get(request, '/test/god-s-soboy/sw.js'), 'CACHE')).toMatch(/^test-god-v\d+$/);
  });

  test('the hub does not link to the stand', async ({ request }) => {
    expect(await get(request, '/')).not.toContain('/test/');
  });

  test.describe('content integrity @spoiler-guarded', () => {
    test.skip(!RUN_SPOILER_GUARDED, 'decodes secret content: runs only in CI or with SPOILER_GUARDED=1');

    for (const [path, app] of [['/god-s-soboy/', 'god-s-soboy'], ['/test/god-s-soboy/', 'god-s-soboy']] as const) {
      test(`every scrambled entry of ${path} decodes, in both languages (nothing printed)`, async ({ request }) => {
        const html = await get(request, path);
        const raw = /const DATA=(\{.*?\});/s.exec(html);
        expect(raw, 'DATA block present').toBeTruthy();
        const data = JSON.parse(raw![1]) as Record<string, string>;
        const ru = Object.keys(data).filter((k) => !k.startsWith('en:'));
        const en = Object.keys(data).filter((k) => k.startsWith('en:')).map((k) => k.slice(3));
        expect(en.sort(), 'English has an entry for every Russian one').toEqual([...ru].sort());
        let broken = 0, windows = 0;
        for (const [id, b64] of Object.entries(data)) {
          try {
            const v = unscramble(app, id, b64) as Record<string, unknown>;
            if (!v || typeof v !== 'object') broken++;
            if ('f' in v) {
              windows++;
              const ok = typeof v.t === 'string' && (v.t as string).trim() && typeof v.q === 'string' && (v.q as string).trim() && Array.isArray(v.f) && (v.f as string[]).every((s) => /^[alms]\|/.test(s));
              if (!ok) broken++;
            }
          } catch {
            broken++;
          }
        }
        expect(broken, 'entries that failed to decode or are malformed').toBe(0);
        expect(windows).toBeGreaterThan(100);
      });
    }
  });
});

/**
 * Stand ↔ production parity (Dasha, 8 Dec 2026): both pages run the same code, apart from the stand's own helpers
 * (['F']). A function whose code differs is a change waiting for its release: listed by name in the report,
 * never as code. Production must never have code the stand lacks (stand first, then production).
 */
test('Год с собой: the stand and production run the same code; what waits for its release is listed by name @parity', async ({ request }) => {
  const [prodHtml, standHtml] = await Promise.all(['/god-s-soboy/', '/test/god-s-soboy/'].map(async (path) => {
    const res = await request.get(path);
    expect(res.status(), path).toBe(200);
    return res.text();
  }));
  const r = parity(prodHtml, standHtml, ['F']);
  // a function the released stand had and the stand has dropped since is a removal waiting for its release (e801059: #favn)
  const released = namedFunctions((await releasedStand('god-s-soboy')).html);
  const removed = r.prodOnly.filter((n) => released.has(n));
  test.info().annotations.push({ type: 'waits-for-release', description: [...r.differ, ...r.standOnly.map((n) => `${n} (new)`), ...removed.map((n) => `${n} (removed)`)].join(', ') || '—' });
  expect(r.prodOnly.filter((n) => !removed.includes(n)), 'functions production has and the stand does not, and never had').toEqual([]);
});

test('Год с собой: production carries nothing from the stand (links, badge, storage prefix, stand helpers, noindex) @parity', async ({ request }) => {
  for (const path of ['/god-s-soboy/', '/god-s-soboy/en/', '/god-s-soboy/sw.js']) {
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

test('Год с собой: a new service worker takes over at once and cleans only its own old caches @pwa', async ({ request }) => {
  for (const [path, prefix] of [['/god-s-soboy/sw.js', 'god-'], ['/test/god-s-soboy/sw.js', 'test-god-']] as const) {
    const res = await request.get(path);
    expect(res.status(), path).toBe(200);
    const js = await res.text();
    expect(js, `${path}: skipWaiting on install`).toMatch(/skipWaiting\(\)/);
    expect(js, `${path}: clients.claim on activate`).toMatch(/clients\.claim\(\)/);
    expect(js, `${path}: old caches of its own prefix are deleted`).toContain(`startsWith('${prefix}')`);
    expect(js, `${path}: a cache name of its own prefix`).toMatch(new RegExp(`const CACHE ?= ?'${prefix}v\\d+'`));
  }
});

