import type { Page } from '@playwright/test';

/**
 * localStorage helpers.
 *
 * Test stands keep their data under a 'test:' prefix (they patch Storage.prototype), so pass
 * { stand: true } for them. Raw access below bypasses that patch on purpose: tests check the
 * real key names the site writes.
 */
export type StorageOpts = { stand?: boolean };
const key = (k: string, o?: StorageOpts) => (o?.stand ? `test:${k}` : k);

/** Write values before the first page script runs. Only sets keys that are absent, so reloads keep the app's own changes. */
export async function seedStorage(page: Page, entries: Record<string, unknown>, o?: StorageOpts) {
  const data = Object.fromEntries(Object.entries(entries).map(([k, v]) => [key(k, o), typeof v === 'string' ? v : JSON.stringify(v)]));
  await page.addInitScript((d) => {
    const set = Object.getOwnPropertyDescriptor(Storage.prototype, 'setItem')!.value as Storage['setItem'];
    const get = Object.getOwnPropertyDescriptor(Storage.prototype, 'getItem')!.value as Storage['getItem'];
    for (const [k, v] of Object.entries(d)) if (get.call(localStorage, k) === null) set.call(localStorage, k, v);
  }, data);
}

/** Raw read of one key, ignoring the stand's prefix patch. */
export async function readStorage<T = unknown>(page: Page, k: string, o?: StorageOpts): Promise<T | null> {
  const raw = await page.evaluate((kk) => {
    // The stand replaces Storage.prototype.getItem; named property access reads the raw entry.
    const ls = localStorage as unknown as Record<string, string>;
    return Object.prototype.hasOwnProperty.call(ls, kk) ? ls[kk] : null;
  }, key(k, o));
  if (raw === null || raw === undefined) return null;
  try {
    return JSON.parse(raw as string) as T;
  } catch {
    return raw as unknown as T;
  }
}

/** All raw key names currently stored for the page's origin. */
export async function storageKeys(page: Page): Promise<string[]> {
  return page.evaluate(() => Array.from({ length: localStorage.length }, (_, i) => localStorage.key(i) as string));
}

/*
 * Note on seeding: string values are written as-is (for keys the site reads raw, like 'god-lang').
 * Keys the site reads with JSON.parse (e.g. «Слово дня» 'slovo-theme') need JSON.stringify('neon').
 */
