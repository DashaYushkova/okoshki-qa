import { readFile } from 'node:fs/promises';
import type { Page } from '@playwright/test';
import { test, expect } from '../../src/fixtures/test';
import { DECLARED_ANALYTICS } from '../../src/data/known-issues';
import { GOOGLE_FONTS } from '../../src/data/routes';
import { at } from '../../src/utils/dates';
import { openItogi, SPOILER_SAFE } from './helpers';

/**
 * «Скачать книгой (PDF)»: the Book of the Year made on the device (jsPDF, 8 Dec 2026).
 * Spoiler-safe: only window 1 is answered; the PDF is checked by its structure (header, pages, size),
 * never read as text, never saved or attached.
 */
test.use({ ...SPOILER_SAFE, reducedMotion: 'reduce' });
const ANSWER = '#sheet textarea[data-i], #sheet input[type=text][data-i]';
const BOOK_FILES = /\/itogi\/(vendor\/jspdf\.umd\.min\.js|fonts\/[A-Za-z-]+\.ttf)$/;

async function answerWindow1(page: Page, it: Awaited<ReturnType<typeof openItogi>>) {
  await it.openDoor(1);
  await page.locator(ANSWER).first().fill('ответ для книги');
  await page.keyboard.press('Escape');
  await expect(page.locator('#veil.on')).toHaveCount(0);
}

/** Desktop path: no share sheet, the file downloads. Returns the name the page gives the file, the name the browser saves it under, and its bytes (in memory only). */
async function downloadBook(page: Page) {
  await page.evaluate(() => {
    const w = window as unknown as { __dlNames: string[] };
    if (w.__dlNames) return;
    w.__dlNames = [];
    const click = HTMLAnchorElement.prototype.click;
    HTMLAnchorElement.prototype.click = function (this: HTMLAnchorElement) {
      if (this.download) w.__dlNames.push(this.download);
      return click.call(this);
    };
  });
  const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 30_000 }), page.locator('#bPdf').click()]);
  const path = await dl.path();
  const name = await page.evaluate(() => (window as unknown as { __dlNames: string[] }).__dlNames.at(-1) ?? '');
  return { name, saved: dl.suggestedFilename(), bytes: path ? await readFile(path) : Buffer.alloc(0) };
}
const pages = (pdf: Buffer) => (pdf.toString('latin1').match(/\/Type\s*\/Page(?!s)/g) ?? []).length;

/** Pretend to be a phone with a share sheet, recording what is shared (name, type, size only). */
async function fakeShareSheet(page: Page, behaviour: 'ok' | 'needs-tap' | 'cancel') {
  await page.addInitScript((b) => {
    const w = window as unknown as { __shared: { name: string; type: string; size: number }[]; __calls: number };
    w.__shared = [];
    w.__calls = 0;
    const mm = window.matchMedia.bind(window);
    window.matchMedia = (q: string) => (q.includes('pointer:coarse') ? ({ matches: true, media: q, addEventListener() {}, removeEventListener() {} } as unknown as MediaQueryList) : mm(q));
    Object.defineProperty(navigator, 'canShare', { configurable: true, value: () => true });
    Object.defineProperty(navigator, 'share', {
      configurable: true,
      value: async (d: { files: File[] }) => {
        w.__calls++;
        if (b === 'needs-tap' && w.__calls === 1) throw new DOMException('needs a user gesture', 'NotAllowedError');
        if (b === 'cancel') throw new DOMException('cancelled', 'AbortError');
        for (const f of d.files) w.__shared.push({ name: f.name, type: f.type, size: f.size });
      },
    });
  }, behaviour);
}
const shared = (page: Page) => page.evaluate(() => (window as unknown as { __shared: { name: string; type: string; size: number }[] }).__shared);

/** Desktop path everywhere: no share sheet. */
async function noShareSheet(page: Page) {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'canShare', { configurable: true, value: undefined });
  });
}

test.describe('Итоги · the book as a PDF @e2e', () => {
  test('with nothing answered the book is not made: a message, no file, no PDF library loaded', async ({ page, network }) => {
    await noShareSheet(page);
    const it = await openItogi(page, at(2026, 12, 8));
    let downloaded = false;
    page.on('download', () => { downloaded = true; });
    await page.locator('#bPdf').click();
    await expect(page.locator('#bMsg')).not.toBeEmpty();
    await page.waitForTimeout(500);
    expect(downloaded).toBe(false);
    expect(network.requests.some((r) => BOOK_FILES.test(new URL(r.url()).pathname))).toBe(false);
    await expect(it.answered).toHaveText('0');
  });

  test('with window 1 answered, a real PDF downloads as itogi-2026-book.pdf, with a cover and a page for the day', async ({ page }) => {
    await noShareSheet(page);
    const it = await openItogi(page, at(2026, 12, 8));
    await answerWindow1(page, it);
    const { name, saved, bytes } = await downloadBook(page);
    // a Latin name since 8 Dec 2026: browsers saved the Cyrillic one as "download"
    expect(name).toBe('itogi-2026-book.pdf');
    expect(saved).toBe('itogi-2026-book.pdf');
    expect(bytes.subarray(0, 5).toString('latin1')).toBe('%PDF-');
    expect(bytes.subarray(-6).toString('latin1')).toContain('%%EOF');
    expect(pages(bytes)).toBeGreaterThanOrEqual(2);
    expect(bytes.length).toBeGreaterThan(20_000); // fonts are embedded
    await expect(page.locator('#bPdf')).toBeEnabled();
  });

  test('in English the file has the same name', async ({ page }) => {
    await noShareSheet(page);
    const it = await openItogi(page, at(2026, 12, 8), { lang: 'en' });
    await answerWindow1(page, it);
    const { name, saved } = await downloadBook(page);
    expect(name).toBe('itogi-2026-book.pdf');
    expect(saved).toBe('itogi-2026-book.pdf');
  });

  test('jsPDF and the fonts load only when the button is pressed, from okoshki.space itself', async ({ page, network }) => {
    await noShareSheet(page);
    const it = await openItogi(page, at(2026, 12, 8));
    await answerWindow1(page, it);
    await page.waitForLoadState('networkidle');
    const before = network.requests.filter((r) => r.resourceType() !== 'other' && BOOK_FILES.test(new URL(r.url()).pathname) && r.frame() === page.mainFrame()).length;
    expect(before, 'nothing of the book is loaded by the page itself').toBe(0);
    await downloadBook(page);
    const own = new URL(page.url()).hostname;
    expect(network.requests.filter((r) => BOOK_FILES.test(new URL(r.url()).pathname)).every((r) => new URL(r.url()).hostname === own)).toBe(true);
    expect(network.foreignHosts([own], [...GOOGLE_FONTS, ...DECLARED_ANALYTICS.cloudflare.hosts])).toEqual([]);
    expect(network.outgoingWrites().map((r) => r.url()).filter((u) => !/cdn-cgi\/rum/.test(u)), 'nothing is sent anywhere').toEqual([]);
  });

  test('pressing it twice makes the book twice without errors', async ({ page }) => {
    await noShareSheet(page);
    const it = await openItogi(page, at(2026, 12, 8));
    await answerWindow1(page, it);
    const a = await downloadBook(page);
    const b = await downloadBook(page);
    expect(pages(b.bytes)).toBe(pages(a.bytes));
  });

  test('on a phone the book goes to the share sheet as a PDF file', async ({ page }) => {
    await fakeShareSheet(page, 'ok');
    const it = await openItogi(page, at(2026, 12, 8));
    await answerWindow1(page, it);
    await page.locator('#bPdf').click();
    await expect.poll(() => shared(page), { timeout: 30_000 }).toHaveLength(1);
    const [f] = await shared(page);
    expect(f.type).toBe('application/pdf');
    expect(f.name).toBe('itogi-2026-book.pdf');
    expect(f.size).toBeGreaterThan(20_000);
  });

  test('when the share sheet needs a fresh tap, a second button saves the book', async ({ page }) => {
    await fakeShareSheet(page, 'needs-tap');
    const it = await openItogi(page, at(2026, 12, 8));
    await answerWindow1(page, it);
    await page.locator('#bPdf').click();
    const again = page.locator('#bMsg button');
    await expect(again).toBeVisible({ timeout: 30_000 });
    await again.click();
    await expect.poll(() => shared(page)).toHaveLength(1);
    await expect(page.locator('#bMsg button')).toHaveCount(0);
  });

  test('closing the share sheet is not an error', async ({ page }) => {
    await fakeShareSheet(page, 'cancel');
    const it = await openItogi(page, at(2026, 12, 8));
    await answerWindow1(page, it);
    await page.locator('#bPdf').click();
    await expect(page.locator('#bPdf')).toBeEnabled({ timeout: 30_000 });
    await page.waitForTimeout(300);
    await expect(page.locator('#bMsg button')).toHaveCount(0);
  });

  test('a letter alone is enough for the book', async ({ page }) => {
    await noShareSheet(page);
    await page.addInitScript(() => localStorage.setItem('itogi-2026', JSON.stringify({ opened: {}, ans: {}, t: {}, letter: 'только письмо', lt: 1 })));
    await openItogi(page, at(2026, 12, 31));
    const { name, bytes } = await downloadBook(page);
    expect(name).toBe('itogi-2026-book.pdf');
    expect(bytes.subarray(0, 5).toString('latin1')).toBe('%PDF-');
    expect(pages(bytes)).toBeGreaterThanOrEqual(2); // the cover and the letter
  });

  test('an answer with emoji and long lines still makes a book', async ({ page }) => {
    await noShareSheet(page);
    const it = await openItogi(page, at(2026, 12, 8));
    await it.openDoor(1);
    await page.locator(ANSWER).first().fill('🎄 ёлка 🎉 ' + 'очень длинная строка без переносов '.repeat(40));
    await page.keyboard.press('Escape');
    const { bytes } = await downloadBook(page);
    expect(bytes.subarray(0, 5).toString('latin1')).toBe('%PDF-');
  });

  test('the book can be made offline once the calendar is installed @pwa', async ({ page, context, browserName }) => {
    test.skip(browserName !== 'chromium', 'service worker checks run in Chromium');
    await noShareSheet(page);
    const it = await openItogi(page, at(2026, 12, 8));
    await page.evaluate(() => navigator.serviceWorker.ready);
    await expect.poll(() => page.evaluate(async () => {
      const ks = await caches.keys();
      const c = ks.find((k) => k.startsWith('itogi-'));
      return c ? !!(await (await caches.open(c)).match('vendor/jspdf.umd.min.js', { ignoreSearch: true })) || !!(await caches.match(new URL('vendor/jspdf.umd.min.js', location.href).href)) : false;
    }), { timeout: 15_000 }).toBe(true);
    await it.reload(); // now controlled by the worker
    await answerWindow1(page, it);
    await context.setOffline(true);
    const { bytes } = await downloadBook(page);
    expect(bytes.subarray(0, 5).toString('latin1')).toBe('%PDF-');
    await context.setOffline(false);
  });
});

test.describe('Итоги · the book when its library cannot load @e2e', () => {
  // the worker would serve the library from its cache, past the blocked request
  test.use({ serviceWorkers: 'block', allowConsoleErrors: ['net::ERR_FAILED'] }); // the blocked request itself is logged by the browser

    test('when the PDF library cannot load, it says so and the button works again', async ({ page }) => {
      await noShareSheet(page);
      const it = await openItogi(page, at(2026, 12, 8));
      await answerWindow1(page, it);
      await page.route('**/vendor/jspdf.umd.min.js', (r) => r.abort());
      let downloads = 0;
      page.on('download', () => downloads++);
      await page.locator('#bPdf').click();
      await expect(page.locator('#bMsg')).not.toBeEmpty();
      await expect(page.locator('#bPdf')).toBeEnabled();
      await page.waitForTimeout(500);
      expect(downloads).toBe(0);
      await page.unroute('**/vendor/jspdf.umd.min.js');
      const { bytes } = await downloadBook(page); // the next press loads the library afresh
      expect(bytes.subarray(0, 5).toString('latin1')).toBe('%PDF-');
    });
});
