import { test, expect } from '@playwright/test'; // HTTP only: no browser page needed
import { BASE_URL, IS_LIVE, PROD_ORIGIN } from '../../src/config/env';
import { absoluteRefs, htmlLang, link, meta, title, parity, namedFunctions } from '../../src/utils/html';
import { expectBasics, expectImage, expectManifest, expectSocialTags, onTarget } from '../../src/utils/static-checks';

/** HTTP-level checks of the hub: markup, social previews, install manifest, assets and hosting. */
test.describe('Hub · static checks @seo', () => {
  let html = '';
  test.beforeAll(async ({ playwright }) => {
    const request = await playwright.request.newContext({ baseURL: BASE_URL });
    const res = await request.get('/');
    expect(res.status()).toBe(200);
    expect(res.headers()['content-type']).toContain('text/html');
    html = await res.text();
    await request.dispose();
  });

  test('document basics: doctype, charset, viewport, description, icons', () => {
    expectBasics(html);
    expect(htmlLang(html)).toBe('ru');
    expect(title(html)).toBe('Okoshki · Календари для рефлексии');
  });

  test('theme colour and app names', () => {
    expect(meta(html, 'theme-color')).toBe('#120d1f');
    expect(meta(html, 'apple-mobile-web-app-title')).toBe('Okoshki');
    expect(meta(html, 'application-name')).toBe('Okoshki');
  });

  test('the hub is indexable (no noindex)', () => {
    expect(meta(html, 'robots') ?? '').not.toMatch(/noindex/);
  });

  test('Open Graph and Twitter preview tags are complete', () => {
    expectSocialTags(html, { url: `${PROD_ORIGIN}/`, title: /Okoshki/ });
    expect(meta(html, 'og:description')).toContain('Год с собой');
  });

  test('the social preview image is a 1200×627 PNG', async ({ request }) => {
    await expectImage(request, onTarget(meta(html, 'og:image')!, BASE_URL), { type: 'png', width: 1200, height: 627 });
  });

  test('the install manifest is valid and its icons match their declared sizes', async ({ request }) => {
    const m = await expectManifest(request, onTarget(link(html, 'manifest')!, BASE_URL), { name: 'Okoshki' });
    expect(m.start_url).toBe('./');
  });

  test('favicon and apple-touch-icon are square PNGs', async ({ request }) => {
    await expectImage(request, onTarget(link(html, 'icon')!, BASE_URL), { type: 'png', square: true });
    const apple = await expectImage(request, onTarget(link(html, 'apple-touch-icon')!, BASE_URL), { type: 'png', square: true });
    expect(apple.width).toBeGreaterThanOrEqual(180);
  });

  test('card pictures and the author photo are real images', async ({ request }) => {
    await expectImage(request, `${BASE_URL}/slovo-card-ru.jpg`, { type: 'jpeg' });
    await expectImage(request, `${BASE_URL}/slovo-card-en.jpg`, { type: 'jpeg' });
    const ava = await expectImage(request, `${BASE_URL}/about.jpg`, { type: 'jpeg' });
    expect(ava.width, 'author photo is sharp on retina at 64 px').toBeGreaterThanOrEqual(128);
  });

  test('no insecure http:// references (mixed content)', () => {
    expect(absoluteRefs(html).filter((u) => u.startsWith('http://'))).toEqual([]);
  });

  test('preconnects to Google Fonts, the only third party', () => {
    const hosts = new Set(absoluteRefs(html).map((u) => new URL(u).hostname));
    hosts.delete('okoshki.space');
    for (const h of hosts) expect(['fonts.googleapis.com', 'fonts.gstatic.com', 'www.linkedin.com', 'www.instagram.com', 'paypal.me', 'boosty.to', 'claude.ai', 'chatgpt.com']).toContain(h);
  });

  test('/en/ is a real page for English link previews', async ({ request }) => {
    const res = await request.get('/en/');
    expect(res.status()).toBe(200);
    const en = await res.text();
    expect(htmlLang(en)).toBe('en');
    expect(title(en)).toBe('Okoshki · Calendars for reflection');
    expect(link(en, 'canonical')).toBe(`${PROD_ORIGIN}/en/`);
    expect(meta(en, 'og:locale')).toBe('en_US');
    expectSocialTags(en, { url: `${PROD_ORIGIN}/en/` });
    expect(meta(en, 'og:description')).not.toMatch(/[А-Яа-я]/);
    expect(en).toContain('url=/?lang=en');
    await expectImage(request, onTarget(meta(en, 'og:image')!, BASE_URL), { type: 'png', width: 1200, height: 627 });
  });

  test('the English preview never mentions the Russian-only «Итоги»', async ({ request }) => {
    const en = await (await request.get('/en/')).text();
    expect(meta(en, 'og:description')).not.toMatch(/Year in Review|Итоги/);
  });

  test('unknown pages return 404', async ({ request }) => {
    expect((await request.get('/this-page-does-not-exist/')).status()).toBe(404);
  });

  test('a calendar folder without the trailing slash redirects to it', async ({ request }) => {
    const res = await request.get('/god-s-soboy', { maxRedirects: 0 });
    expect([301, 302, 307, 308]).toContain(res.status());
    expect(res.headers()['location']).toMatch(/\/god-s-soboy\/$/);
  });

  test.describe('production hosting @live', () => {
    test.skip(!IS_LIVE, 'only meaningful against okoshki.space');

    test('http:// redirects to https://', async ({ request }) => {
      const res = await request.get('http://okoshki.space/', { maxRedirects: 0 });
      expect([301, 302, 307, 308]).toContain(res.status());
      expect(res.headers()['location']).toMatch(/^https:\/\/okoshki\.space\//);
    });

    test('the old okoshki.github.io address redirects to the custom domain', async ({ request }) => {
      const res = await request.get('https://okoshki.github.io/', { maxRedirects: 0 });
      expect([301, 302, 307, 308]).toContain(res.status());
      expect(res.headers()['location']).toMatch(/^https?:\/\/okoshki\.space\/?/);
    });

    test('www.okoshki.space reaches the site', async ({ request }) => {
      const res = await request.get('https://www.okoshki.space/');
      expect(res.ok()).toBe(true);
      expect(new URL(res.url()).hostname).toMatch(/^(www\.)?okoshki\.space$/);
    });

    test('responses are served through the Cloudflare proxy (it provides HTTPS)', async ({ request }) => {
      const res = await request.get('/');
      expect(res.headers()['server'] ?? '').toMatch(/cloudflare/i);
    });
  });
});

/**
 * Stand ↔ production parity (Dasha, 8 Dec 2026): both pages run the same code, apart from the stand's own helpers
 * (['F']). A function whose code differs is a change waiting for its release: listed by name in the report,
 * never as code. Production must never have code the stand lacks (stand first, then production).
 */
test('Главная: the stand and production run the same code; what waits for its release is listed by name @parity', async ({ request }) => {
  const [prodHtml, standHtml] = await Promise.all(['/', '/test/'].map(async (path) => {
    const res = await request.get(path);
    expect(res.status(), path).toBe(200);
    return res.text();
  }));
  const r = parity(prodHtml, standHtml, ['F']);
  test.info().annotations.push({ type: 'waits-for-release', description: [...r.differ, ...r.standOnly.map((n) => `${n} (new)`)].join(', ') || '—' });
  expect(r.prodOnly, 'functions production has and the stand does not').toEqual([]);
});

test('Главная: production carries nothing from the stand (links, badge, storage prefix, stand helpers, noindex) @parity', async ({ request }) => {
  for (const path of ['/', '/en/']) {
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

