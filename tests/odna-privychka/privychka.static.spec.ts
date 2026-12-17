import { test, expect } from '@playwright/test'; // HTTP only: no browser page needed
import { BASE_URL } from '../../src/config/env';
import { htmlLang, link, meta, swConst, swFiles } from '../../src/utils/html';
import { release } from '../../src/utils/release';
import { expectManifest } from '../../src/utils/static-checks';
import { ASKS, DRAFT_WINDOWS, sample } from './helpers';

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
    // site e015654: before a design is chosen the page shows the aqua tamagotchi; the camellia keeps the plain names
    expect(link(html, 'manifest')).toBe('manifest-pet-aqua.webmanifest?v=2'); // ?v=2 since 87fe335 (17 Dec 2026)
    for (const m of ['manifest', 'manifest-en', ...['pet', 'crystal'].flatMap((d) => (d === 'pet' ? ['aqua', 'pink', 'peach', 'violet'] : ['aqua', 'violet', 'pink', 'silver']).flatMap((c) => [`manifest-${d}-${c}`, `manifest-${d}-${c}-en`]))]) {
      await expectManifest(request, `${BASE_URL}${BASE}${m}.webmanifest`);
      // «25 шагов к новой привычке.» / "25 steps to a new habit." since 395f1b6 (Dasha «да», 13 Dec 2026, 14:32)
      const desc = JSON.parse(await get(request, `${BASE}${m}.webmanifest`)).description;
      expect(desc, `${m}: the description`).toBe(m.endsWith('-en') ? '25 steps to a new habit.' : '25 шагов к новой привычке.');
    }
  });

  // 823f8c2: the link preview and the story covers; «25 шагов» instead of «25 окон» in the head
  // the og:* tags are production-only (the stand page has none): they are checked on the real page after the release
  test('link preview: og.png 1200×627 is served, a large twitter card, «25 шагов» in the description; the story covers are served and precached', async ({ request }) => {
    const html = await get(request, BASE);
    const head = html.slice(0, html.indexOf('</head>'));
    expect(meta(head, 'twitter:card')).toBe('summary_large_image');
    expect(meta(head, 'description')).toBe('Календарь на одну привычку: 25 шагов по утрам и одна отметка вечером. Начать можно в любой день с 1 января.');
    expect(head.includes('25 окон'), 'no «25 окон» left in the head').toBe(false);
    const og = await request.get(`${BASE_URL}${BASE}og.png`);
    expect(og.status()).toBe(200);
    expect(og.headers()['content-type']).toMatch(/image\/png/);
    const b = await og.body();
    expect([b.readUInt32BE(16), b.readUInt32BE(20)], 'og.png size').toEqual([1200, 627]);
    for (const f of ['story-ru.jpg', 'story-en.jpg']) {
      const r = await request.get(`${BASE_URL}${BASE}${f}`);
      expect(r.status(), f).toBe(200);
      expect(r.headers()['content-type'], f).toMatch(/image\/jpeg/);
    }
    expect(swFiles(await get(request, `${BASE}sw.js`)), 'the covers work offline').toEqual(expect.arrayContaining(['./story-ru.jpg', './story-en.jpg']));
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

  // site a44876a: windows 1–3 hold Dasha's draft texts — checked only for being there, never printed (no spoilers);
  // windows 4–25 hold sample texts; windows 2, 3, 10 and 17 ask a question; window 12 has a long task
  test('windows 1–3 hold draft texts and 4–25 sample texts; 2, 3, 10 and 17 ask a question', async ({ request }) => {
    const html = await get(request, BASE);
    const c = /const C = (\[[\s\S]*?\]);/.exec(html)?.[1];
    expect(c, 'the content array').toBeTruthy();
    type W = { m: string; t: string; q?: boolean };
    const arr = JSON.parse(c!) as { ru: W; en: W }[];
    expect(arr).toHaveLength(25);
    const s = (n: number, l: 'ru' | 'en') => ({ m: sample[l].m(n), t: sample[l].t(n), ...(ASKS.includes(n) ? { q: true } : {}) });
    arr.forEach((x, i) => {
      const n = i + 1;
      for (const l of ['ru', 'en'] as const) {
        const w = x[l];
        // only booleans and counts in the messages: the draft texts are never printed
        expect(w.q === true, `window ${n} ${l}: asks a question`).toBe(ASKS.includes(n));
        if (DRAFT_WINDOWS.includes(n)) {
          expect(typeof w.m === 'string' && w.m.trim().length > 0 && typeof w.t === 'string' && w.t.trim().length > 0, `window ${n} ${l}: a draft text is there`).toBe(true);
          expect(w.m === s(n, l).m || w.t === s(n, l).t || /^(Образец|Текст-образец|Sample|A sample)/.test(w.m + w.t), `window ${n} ${l}: not a sample`).toBe(false);
        } else if (n === 12) {
          expect(w.m).toBe(s(n, l).m);
          expect(w.t.startsWith(s(n, l).t), `window 12 ${l}: the long task starts as a sample`).toBe(true);
          expect(w.t.length, `window 12 ${l}: the long task`).toBeGreaterThan(s(n, l).t.length + 100);
        } else {
          expect(w).toEqual(s(n, l));
        }
      }
    });
  });
});

/**
 * The real «Одна привычка»: until its release okoshki.space/odna-privychka/ answers 404 (Dasha, 11 Dec 2026, 13:35:
 * «её пока не открываем»); production was unfrozen on 13 Dec 2026, 23:04 («все можно пускать в прод»), and from the
 * release (src/utils/release.ts reads which it is) the page is there, in Russian, indexed like the other calendars,
 * installable, with its own fonts and nothing from the stands. Its page text holds the real windows: only yes/no and
 * counts here, so a failure message cannot quote it.
 */
test.describe('Одна привычка · the real site @live @pwa', () => {
  test('okoshki.space/odna-privychka/: 404 before its release; after it the calendar, with a cache, manifests and fonts of its own', async ({ request }) => {
    const res = await request.get('/odna-privychka/', { maxRedirects: 0 });
    if (!(await release()).privychka) return void expect(res.status()).toBe(404);
    expect(res.status()).toBe(200);
    const html = await res.text();
    expect(htmlLang(html)).toBe('ru');
    expect(/noindex/.test(meta(html, 'robots') ?? ''), 'the real calendar is not marked noindex').toBe(false);
    expect(html.includes('/test/'), 'no link or file from the stands').toBe(false);
    expect(html.includes('id="pStand"'), 'no stand panel').toBe(false);
    expect(html.includes('fonts.googleapis.com'), 'no Google Fonts').toBe(false);
    const fonts = [...new Set([...html.matchAll(/url\((?:'|")?(fonts\/[^)'"]+\.woff2)/g)].map((m) => m[1]))];
    expect(fonts.length, 'self-hosted fonts').toBeGreaterThan(0);
    for (const f of fonts) expect((await request.get(`/odna-privychka/${f}`)).status(), f).toBe(200);
    const manifest = link(html, 'manifest')?.replace(/\?.*$/, ''); // ?v=2 from the release after 87fe335
    expect(manifest, 'a manifest').toBeTruthy();
    for (const m of [manifest!, 'manifest.webmanifest', 'manifest-en.webmanifest']) {
      await expectManifest(request, `${BASE_URL}/odna-privychka/${m}`);
      const desc = JSON.parse(await get(request, `/odna-privychka/${m}`)).description;
      expect(desc, `${m}: the description`).toBe(m.endsWith('-en.webmanifest') ? '25 steps to a new habit.' : '25 шагов к новой привычке.');
    }
    // 823f8c2 (next release): with «25 шагов» in og:description the link preview is complete
    if ((meta(html, 'og:description') ?? '').startsWith('25 шагов')) {
      expect(meta(html, 'og:description')).toBe('25 шагов на одну привычку: утром послание и маленькое задание, вечером отметка.');
      expect(meta(html, 'og:image')).toBe('https://okoshki.space/odna-privychka/og.png');
      expect([meta(html, 'og:image:width'), meta(html, 'og:image:height')]).toEqual(['1200', '627']);
      expect(meta(html, 'og:image:alt')).toBe('Календарь «Одна привычка»: тамагочи, кристалл и камелия');
      expect(meta(html, 'twitter:card')).toBe('summary_large_image');
      expect((await request.get('/odna-privychka/og.png')).status()).toBe(200);
    }
    const sw = await get(request, '/odna-privychka/sw.js');
    expect(/privychka-v\d+/.test(sw), 'the service worker has a cache of its own').toBe(true);
    expect(sw.includes('test-privychka'), 'not the stand cache').toBe(false);
  });

  test('the picture of its card on the main page answers 200 once it is released', async ({ request }) => {
    test.skip(!(await release()).privychka, 'not released yet');
    const res = await request.get('/privychka-card.jpg');
    expect(res.status()).toBe(200);
    expect(res.headers()['content-type']).toMatch(/image\/jpeg/);
  });
});

/**
 * Home-screen icons and start-screen videos (stand 97c4692, 87fe335, 1d4b630; Dasha, 17 Dec 2026). The new tamagotchi and
 * crystal icons reach phones because every address carries ?v=2; the crystal and camellia start cards play a short video.
 */
test.describe('Одна привычка · icons with ?v=2 and the start-card videos @pwa', () => {
  const COLORS = { pet: ['aqua', 'pink', 'peach', 'violet'], crystal: ['aqua', 'violet', 'pink', 'silver'] } as const;
  /** Width and height from a PNG's IHDR. */
  const pngSize = (b: Buffer) => [b.readUInt32BE(16), b.readUInt32BE(20)];
  const getBytes = async (request: import('@playwright/test').APIRequestContext, path: string) => {
    const res = await request.get(path);
    expect(res.status(), path).toBe(200);
    return res.body();
  };

  test('every tamagotchi and crystal icon keeps its size, and every manifest points to icons with ?v=2 that load', async ({ request }) => {
    for (const [d, colors] of Object.entries(COLORS))
      for (const c of colors) {
        expect(pngSize(await getBytes(request, `${BASE}apple-touch-icon-${d}-${c}.png?v=2`)), `${d} ${c} 180`).toEqual([180, 180]);
        expect(pngSize(await getBytes(request, `${BASE}icon-${d}-${c}-192.png?v=2`)), `${d} ${c} 192`).toEqual([192, 192]);
        expect(pngSize(await getBytes(request, `${BASE}icon-${d}-${c}-512.png?v=2`)), `${d} ${c} 512`).toEqual([512, 512]);
        for (const en of ['', '-en']) {
          const m = JSON.parse((await getBytes(request, `${BASE}manifest-${d}-${c}${en}.webmanifest?v=2`)).toString());
          const srcs: string[] = m.icons.map((i: { src: string }) => i.src);
          expect(srcs, `manifest-${d}-${c}${en}`).toEqual([`icon-${d}-${c}-192.png?v=2`, `icon-${d}-${c}-512.png?v=2`]);
        }
      }
    // the camellia keeps the plain names (and its icons), with the same ?v=2
    expect(pngSize(await getBytes(request, `${BASE}apple-touch-icon.png?v=2`))).toEqual([180, 180]);
    for (const m of ['manifest', 'manifest-en'])
      expect(JSON.parse((await getBytes(request, `${BASE}${m}.webmanifest?v=2`)).toString()).icons.map((i: { src: string }) => i.src)).toEqual(['icon-192.png?v=2', 'icon-512.png?v=2']);
  });

  test('the service worker precaches the ?v=2 addresses and not the start videos', async ({ request }) => {
    const files = swFiles((await getBytes(request, `${BASE}sw.js`)).toString());
    const icons = files.filter((f) => /\.(png|webmanifest)(\?|$)/.test(f) && !/og|story/.test(f));
    expect(icons.length, 'icons and manifests are precached').toBeGreaterThan(30);
    expect(icons.filter((f) => !f.endsWith('?v=2')), 'every icon and manifest address ends in ?v=2').toEqual([]);
    expect(files.filter((f) => f.endsWith('.mp4') || f.includes('.mp4?')), 'no video is precached (1d4b630)').toEqual([]);
  });

  test('the eight start-card videos exist: crystal and camellia, every colour (1d4b630)', async ({ request }) => {
    for (const v of ['crystal-aqua', 'crystal-violet', 'crystal-pink', 'crystal-silver', 'camellia-cream', 'camellia-terra', 'camellia-sage', 'camellia-powder']) {
      const res = await request.get(`${BASE}pv-${v}.mp4?v=1`);
      expect(res.status(), v).toBe(200);
      const b = await res.body();
      expect(b.subarray(4, 8).toString('latin1'), `${v} is an MP4`).toBe('ftyp');
    }
  });
});

