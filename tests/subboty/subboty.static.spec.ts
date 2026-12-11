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

test.describe('Офлайн-субботы · static checks @seo @pwa', () => {
  test('page basics and a complete social preview', async ({ request }) => {
    const html = await get(request, '/subboty/');
    expectBasics(html);
    expect(htmlLang(html)).toBe('ru');
    expect(title(html)).toBe('Офлайн-субботы');
    const og = expectSocialTags(html, { url: `${PROD_ORIGIN}/subboty/`, title: 'Офлайн-субботы' });
    await expectImage(request, onTarget(og, BASE_URL), { type: 'png', width: 1200, height: 627 });
  });

  test('installable in Russian and English', async ({ request }) => {
    const html = await get(request, '/subboty/');
    expect(link(html, 'manifest')).toBe('manifest.webmanifest');
    await expectManifest(request, `${BASE_URL}/subboty/manifest.webmanifest`);
    await expectManifest(request, `${BASE_URL}/subboty/manifest-en.webmanifest`);
  });

  test('works fully offline: fonts are self-hosted, no Google Fonts', async ({ request }) => {
    const html = await get(request, '/subboty/');
    expect(html).not.toContain('fonts.googleapis.com');
    const fonts = [...new Set([...html.matchAll(/url\((fonts\/[^)]+\.woff2)\)/g)].map((m) => m[1]))];
    expect(fonts.length).toBeGreaterThanOrEqual(8);
    for (const f of fonts) expect((await request.get(`${BASE_URL}/subboty/${f}`)).status(), f).toBe(200);
  });

  test('the service worker precaches the page, icons and every font', async ({ request }) => {
    const sw = await get(request, '/subboty/sw.js');
    expect(swConst(sw, 'CACHE')).toMatch(/^subboty-v\d+$/);
    expect(sw).toMatch(/startsWith\(['"]subboty-['"]\)/);
    const files = swFiles(sw);
    const html = await get(request, '/subboty/');
    for (const f of new Set([...html.matchAll(/url\((fonts\/[^)]+\.woff2)\)/g)].map((m) => `./${m[1]}`))) expect(files, `${f} must be precached`).toContain(f);
    for (const f of files) expect((await request.get(new URL(f, `${BASE_URL}/subboty/`).toString())).status(), f).toBe(200);
  });

  // a full card on the hub since the release of 11 Dec 2026 (15d8711, «(stand 8025185)»), no longer under «Скоро»
  test('is linked from the hub with its own card', async ({ request }) => {
    const hub = await get(request, '/');
    expect(hub).toMatch(/<a[^>]*id="aSub"[^>]*href="subboty\/"|<a[^>]*href="subboty\/"[^>]*id="aSub"/);
    expect(hub).toContain('subboty-card.jpg');
    expect((await request.get(new URL('subboty-card.jpg', `${BASE_URL}/`).toString())).status()).toBe(200);
  });

  test('the stand is hidden from search engines', async ({ request }) => {
    const html = await get(request, '/test/subboty/');
    expect(meta(html, 'robots')).toMatch(/noindex/);
    expect(swConst(await get(request, '/test/subboty/sw.js'), 'CACHE')).toMatch(/^test-subboty-v\d+$/);
  });

  test.describe('content integrity @spoiler-guarded', () => {
    test.skip(!RUN_SPOILER_GUARDED, 'decodes secret content: runs only in CI or with SPOILER_GUARDED=1');

    for (const path of ['/subboty/', '/test/subboty/']) {
      test(`${path}: every weekly surprise decodes in both languages (nothing printed)`, async ({ request }) => {
        const html = await get(request, path);
        const sur = JSON.parse(/const SUR = (\{.*?\});/s.exec(html)![1]) as Record<string, string>;
        const ids = Object.keys(sur).map(Number);
        expect(ids.length, 'one surprise per Saturday').toBe(52);
        expect(Math.max(...ids)).toBeLessThan(52);
        let broken = 0;
        for (const [i, b64] of Object.entries(sur)) {
          try {
            const o = unscramble('subboty', i, b64) as Record<string, unknown>;
            if (!String(o.ru ?? '').trim() || !String(o.en ?? '').trim()) broken++;
          } catch {
            broken++;
          }
        }
        expect(broken, 'surprises that fail to decode or miss a language').toBe(0);
      });
    }
  });
});

/**
 * Stand ↔ production parity (Dasha, 8 Dec 2026): both pages run the same code, apart from the stand's own helpers
 * (['sandboxRender']). A function whose code differs is a change waiting for its release: listed by name in the report,
 * never as code. Production must never have code the stand lacks (stand first, then production).
 */
test('Офлайн-субботы: the stand and production run the same code; what waits for its release is listed by name @parity', async ({ request }) => {
  const [prodHtml, standHtml] = await Promise.all(['/subboty/', '/test/subboty/'].map(async (path) => {
    const res = await request.get(path);
    expect(res.status(), path).toBe(200);
    return res.text();
  }));
  const r = parity(prodHtml, standHtml, ['sandboxRender']);
  // a function the released stand had and the stand has dropped since is a removal waiting for its release (e801059: #favn)
  const released = namedFunctions((await releasedStand('subboty')).html);
  const removed = r.prodOnly.filter((n) => released.has(n));
  test.info().annotations.push({ type: 'waits-for-release', description: [...r.differ, ...r.standOnly.map((n) => `${n} (new)`), ...removed.map((n) => `${n} (removed)`)].join(', ') || '—' });
  expect(r.prodOnly.filter((n) => !removed.includes(n)), 'functions production has and the stand does not, and never had').toEqual([]);
});

test('Офлайн-субботы: production carries nothing from the stand (links, badge, storage prefix, stand helpers, noindex) @parity', async ({ request }) => {
  for (const path of ['/subboty/', '/subboty/en/', '/subboty/sw.js']) {
    const res = await request.get(path);
    expect(res.status(), path).toBe(200);
    const body = await res.text();
    expect(body.includes('/test/'), `${path}: a link to the stands`).toBe(false);
    expect(/Тестовый стенд|Test stand/.test(body), `${path}: the stand badge`).toBe(false);
    expect(/['"]test:['"]/.test(body), `${path}: the stands' storage prefix`).toBe(false);
    expect(/<meta[^>]+noindex/i.test(body), `${path}: noindex`).toBe(false);
    const fns = namedFunctions(body);
    for (const helper of ['sandboxRender']) expect(fns.has(helper), `${path}: the stand helper ${helper}()`).toBe(false);
  }
});

test('Офлайн-субботы: a new service worker takes over at once and cleans only its own old caches @pwa', async ({ request }) => {
  for (const [path, prefix] of [['/subboty/sw.js', 'subboty-'], ['/test/subboty/sw.js', 'test-subboty-']] as const) {
    const res = await request.get(path);
    expect(res.status(), path).toBe(200);
    const js = await res.text();
    expect(js, `${path}: skipWaiting on install`).toMatch(/skipWaiting\(\)/);
    expect(js, `${path}: clients.claim on activate`).toMatch(/clients\.claim\(\)/);
    expect(js, `${path}: old caches of its own prefix are deleted`).toContain(`startsWith('${prefix}')`);
    expect(js, `${path}: a cache name of its own prefix`).toMatch(new RegExp(`const CACHE ?= ?'${prefix}v\\d+'`));
  }
});

