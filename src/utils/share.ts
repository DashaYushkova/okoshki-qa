import { readFile } from 'node:fs/promises';
import { expect, type Locator, type Page } from '@playwright/test';
import { jpegSize, pngSize } from './files';

/**
 * «Поделиться» in every calendar (site 1f6a2fa and, in «Слово дня», 504fec2 / e801059; Dasha, 10 Dec 2026): three
 * buttons, «Телеграм» (a t.me/share link whose url parameter carries the whole message: the calendar's line, an
 * empty line, the link), «Инстаграм» (a 1080×1920 story picture: the share sheet on a phone, a download plus
 * instagram.com in a new tab on a computer) and «Ещё» (the share sheet with the same message; «Ссылка» copying the
 * address where there is no share sheet).
 */
export const SHARE_LABELS = {
  ru: { tg: 'Телеграм', ig: 'Инстаграм', more: 'Ещё', link: 'Ссылка', saved: 'Картинка сохранена', copied: 'Скопировано' },
  en: { tg: 'Telegram', ig: 'Instagram', more: 'More', link: 'Link', saved: 'Picture saved', copied: 'Copied' },
} as const;

/** The message a t.me/share link carries: everything sits in `url`, there is no `text`. */
export function tgMessage(href: string): { base: string; url: string | null; text: string | null } {
  const u = new URL(href);
  return { base: u.origin + u.pathname, url: u.searchParams.get('url'), text: u.searchParams.get('text') };
}

export type Shared = { title?: string; text?: string; url?: string; files?: { name: string; type: string; width: number; height: number }[] };

/**
 * Give the page a share sheet that only records what it is handed (files with their pixel size). Call before the
 * page loads. `files: false` makes canShare refuse files, as some browsers do.
 */
export async function fakeShareSheet(page: Page, o: { files?: boolean } = {}) {
  await page.addInitScript((files) => {
    const w = window as unknown as { __qaShared: unknown[] };
    w.__qaShared = [];
    const share = async (d: { title?: string; text?: string; url?: string; files?: File[] }) => {
      const out: Record<string, unknown> = { title: d.title, text: d.text, url: d.url };
      if (d.files) out.files = await Promise.all(d.files.map(async (f) => { const b = await createImageBitmap(f); return { name: f.name, type: f.type, width: b.width, height: b.height }; }));
      w.__qaShared.push(out);
    };
    Object.defineProperty(navigator, 'share', { configurable: true, value: share });
    Object.defineProperty(navigator, 'canShare', { configurable: true, value: (d?: { files?: unknown[] }) => !d?.files || files });
  }, o.files ?? true);
}

/** Take the share sheet away, as on most computers. Call before the page loads. */
export async function noShareSheet(page: Page) {
  await page.addInitScript(() => {
    for (const k of ['share', 'canShare']) {
      try { Object.defineProperty(Navigator.prototype, k, { configurable: true, value: undefined }); } catch { /* ignore */ }
      try { Object.defineProperty(navigator, k, { configurable: true, value: undefined }); } catch { /* ignore */ }
    }
  });
}

export const sharedSoFar = (page: Page) => page.evaluate(() => (window as unknown as { __qaShared?: Shared[] }).__qaShared ?? []);
/** What the page copied; needs the `clipboard` fixture in the test. */
export const copiedSoFar = (page: Page) => page.evaluate(() => (window as unknown as { __copied?: string[] }).__copied ?? []);
export const isCoarse = (page: Page) => page.evaluate(() => matchMedia('(any-pointer:coarse)').matches);

/** A downloaded picture's name and pixel size (PNG or JPEG). */
export async function pictureOf(download: import('@playwright/test').Download) {
  const buf = await readFile((await download.path())!);
  const jpeg = buf[0] === 0xff && buf[1] === 0xd8;
  return { name: download.suggestedFilename(), type: jpeg ? 'image/jpeg' : 'image/png', ...(jpeg ? jpegSize(buf) : pngSize(buf)), bytes: buf };
}

/** instagram.com answered by a stub page: tests never reach the real site (and the sandbox cannot). */
export async function stubInstagram(page: Page) {
  await page.context().route(/^https:\/\/(www\.)?instagram\.com\//, (r) => r.fulfill({ contentType: 'text/html', body: '<!doctype html><title>instagram stub</title>' }));
}

/** «Инстаграм» on a computer: the picture is saved and instagram.com opens in a new tab, both from one tap. */
export async function instagramOnComputer(page: Page, button: Locator) {
  await stubInstagram(page);
  // every label the button shows from now on: «Картинка сохранена» flashes for a moment, and in desktop Safari
  // handling the new tab took longer than the flash (11 Dec 2026), so the label is recorded, not read afterwards
  await button.evaluate((b) => {
    const seen: string[] = ((window as unknown as { __igLabels: string[] }).__igLabels = []);
    new MutationObserver(() => seen.push((b.textContent ?? '').replace(/\s+/g, ' ').trim())).observe(b, { subtree: true, childList: true, characterData: true });
  });
  // since site 619178d the button is hidden on a computer; its handler is still there, so it is pressed from script
  const [download, tab] = await Promise.all([page.waitForEvent('download'), page.context().waitForEvent('page'), pressHidden(button)]);
  await tab.waitForURL(/instagram/, { timeout: 10_000 }).catch(() => undefined);
  const url = tab.url();
  await tab.close();
  const picture = await pictureOf(download);
  const labels = await page.evaluate(() => (window as unknown as { __igLabels: string[] }).__igLabels);
  return { picture, tab: url, labels };
}

/** A click from script, for a control that is hidden on this kind of screen but still wired up. */
export const pressHidden = (button: Locator) => button.evaluate((e) => (e as HTMLElement).click());

/**
 * The three buttons inside `root`, in order, with their labels and the Telegram message. Since site 619178d (Dasha,
 * 11 Dec 2026, 12:01) «Инстаграм» is shown only where there is a touch pointer: on a computer it is hidden.
 */
export async function expectThreeButtons(root: Locator, lang: 'ru' | 'en', o: { line: string; site: string; moreLabel?: 'more' | 'link' }) {
  const L = SHARE_LABELS[lang];
  const b = root.locator('[data-sh]');
  await expect(b).toHaveCount(3);
  await expect(b.nth(0)).toBeVisible();
  await expect(b.nth(2)).toBeVisible();
  if (await isCoarse(root.page())) await expect(b.nth(1), 'Instagram on a touch screen').toBeVisible();
  else await expect(b.nth(1), 'no Instagram on a computer (619178d)').toBeHidden();
  expect(await b.evaluateAll((els) => els.map((e) => (e as HTMLElement).dataset.sh))).toEqual(['tg', 'ig', 'more']);
  await expect(b.nth(0)).toHaveText(L.tg);
  await expect(b.nth(1)).toHaveText(L.ig);
  await expect(b.nth(2)).toHaveText(L[o.moreLabel ?? 'more']);
  for (const x of await b.all()) await expect(x.locator('svg')).toHaveAttribute('aria-hidden', 'true');
  await expect(b.nth(0)).toHaveAttribute('target', '_blank');
  await expect(b.nth(0)).toHaveAttribute('rel', /noopener/);
  const msg = tgMessage((await b.nth(0).getAttribute('href'))!);
  expect(msg.base).toBe('https://t.me/share/url');
  expect(msg.text, 'the whole message is in the url parameter').toBeNull();
  expect(msg.url).toBe(`${o.line}\n\n${o.site}`);
  return b;
}

/**
 * With no share sheet (noShareSheet), a function that taps «Инстаграм» and returns the saved picture's bytes; on a
 * computer it also closes the instagram.com tab. For comparing pictures made from different data.
 */
export async function storyGrabber(page: Page, button: Locator) {
  const coarse = await isCoarse(page);
  await stubInstagram(page);
  return async () => {
    const dl = page.waitForEvent('download');
    const tab = coarse ? null : page.context().waitForEvent('page');
    await (coarse ? button.click() : pressHidden(button));
    const d = await dl;
    if (tab) await (await tab).close();
    return (await pictureOf(d)).bytes;
  };
}

/**
 * Tap «Телеграм» for real: the new tab's address (t.me answered by a stub) gives the message Telegram receives, with
 * whatever the page set on the link at the tap.
 */
export async function telegramOnClick(page: Page, button: Locator) {
  await page.context().route(/^https:\/\/t\.me\//, (r) => r.fulfill({ contentType: 'text/html', body: '<!doctype html><title>telegram stub</title>' }));
  const [tab] = await Promise.all([page.context().waitForEvent('page'), button.click()]);
  await tab.waitForURL(/t\.me/, { timeout: 10_000 }).catch(() => undefined);
  const msg = tgMessage(tab.url());
  await tab.close();
  return msg;
}
