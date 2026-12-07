import { test, expect } from '@playwright/test'; // HTTP only: no browser page needed
import { ITOGI_URL } from '../../src/config/env';
import { htmlLang, link, swConst, swFiles } from '../../src/utils/html';
import { expectBasics, expectManifest } from '../../src/utils/static-checks';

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
    expect(swConst(sw, 'CACHE')).toBeTruthy();
    for (const f of swFiles(sw)) expect((await request.get(new URL(f, ITOGI_URL).toString())).status(), f).toBe(200);
  });
});
