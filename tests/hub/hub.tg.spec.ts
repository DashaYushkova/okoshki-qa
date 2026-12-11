import { test, expect } from '../../src/fixtures/test';
import type { Browser } from '@playwright/test';

/**
 * okoshki.space/tg — a short link straight to the Telegram channel (site 4fa8f2a, stand only as /test/tg/; Dasha,
 * 11 Dec 2026: for stories and the Instagram profile, in production by 18 Dec). The channel is answered by a stub:
 * tests never reach t.me.
 */
const CHANNEL = 'https://t.me/okoshki_space';
const PATH = '/test/tg/';

async function landsOn(browser: Browser, js: boolean) {
  const ctx = await browser.newContext({ ...test.info().project.use, javaScriptEnabled: js, baseURL: test.info().project.use.baseURL });
  await ctx.route(/^https:\/\/t\.me\//, (r) => r.fulfill({ contentType: 'text/html', body: '<!doctype html><title>channel stub</title>' }));
  const page = await ctx.newPage();
  await page.goto(PATH);
  await page.waitForURL(CHANNEL, { timeout: 10_000 });
  const url = page.url();
  await ctx.close();
  return url;
}

test.describe('/tg/ · the short link to the Telegram channel @e2e', () => {
  for (const js of [true, false])
    test(`${js ? 'with' : 'without'} JavaScript it lands on the channel`, async ({ browser }) => {
      expect(await landsOn(browser, js)).toBe(CHANNEL);
    });

  test('if the jump does not happen, the page says what it opens and links to the channel; it is not indexed', async ({ request }) => {
    const res = await request.get(PATH);
    expect(res.status()).toBe(200);
    const html = await res.text();
    expect(html).toMatch(/<meta name="robots" content="noindex">/);
    expect(html).toMatch(/<meta http-equiv="refresh" content="0;url=https:\/\/t\.me\/okoshki_space">/);
    expect(html).toContain('<link rel="canonical" href="https://t.me/okoshki_space">');
    expect(html).toContain(`location.replace('${CHANNEL}')`);
    expect(html).toContain(`<a href="${CHANNEL}">Открыть канал · Open the channel</a>`);
    expect(html).toContain('Открываем канал Okoshki в Телеграме…');
    expect(html).not.toMatch(/serviceWorker/);
  });
});
