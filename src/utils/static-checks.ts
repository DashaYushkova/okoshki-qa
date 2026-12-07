import { expect, type APIRequestContext } from '@playwright/test';
import { jpegSize, pngSize } from './files';
import { link, meta } from './html';

/** Resolve an absolute production URL (og:image etc.) against the environment under test. */
export function onTarget(url: string, base: string): string {
  const u = new URL(url, base + '/');
  return new URL(u.pathname + u.search, base + '/').toString();
}

export async function expectImage(request: APIRequestContext, url: string, o: { type: 'png' | 'jpeg'; width?: number; height?: number; square?: boolean }) {
  const res = await request.get(url);
  expect(res.status(), url).toBe(200);
  const body = await res.body();
  const size = o.type === 'png' ? pngSize(body) : jpegSize(body);
  if (o.width) expect(size.width, `${url} width`).toBe(o.width);
  if (o.height) expect(size.height, `${url} height`).toBe(o.height);
  if (o.square) expect(size.width, `${url} must be square`).toBe(size.height);
  return size;
}

/** Validates a web app manifest and every icon it lists (reachable, PNG, real size = declared size). */
export async function expectManifest(request: APIRequestContext, url: string, o: { lang?: string; name?: string | RegExp; display?: string } = {}) {
  const res = await request.get(url);
  expect(res.status(), url).toBe(200);
  const m = JSON.parse(await res.text());
  for (const k of ['name', 'short_name', 'start_url', 'scope', 'display', 'background_color', 'theme_color', 'icons']) expect(m, `${url} needs "${k}"`).toHaveProperty(k);
  if (o.lang) expect(m.lang).toBe(o.lang);
  if (o.name) expect(m.name).toMatch(o.name);
  if (o.display) expect(m.display).toBe(o.display);
  expect(m.background_color).toMatch(/^#[0-9a-f]{6}$/i);
  expect(m.theme_color).toMatch(/^#[0-9a-f]{6}$/i);
  expect(m.short_name.length, 'short_name should fit under a home-screen icon').toBeLessThanOrEqual(20);
  const sizes = new Set<string>();
  for (const icon of m.icons) {
    const declared = String(icon.sizes);
    sizes.add(declared);
    const [w, h] = declared.split('x').map(Number);
    await expectImage(request, new URL(icon.src, url).toString(), { type: 'png', width: w, height: h });
    expect(icon.type).toBe('image/png');
  }
  expect([...sizes], 'install prompts need 192 and 512 icons').toEqual(expect.arrayContaining(['192x192', '512x512']));
  return m;
}

/** Open Graph / social preview tags; returns the og:image URL resolved on the target. */
export function expectSocialTags(html: string, o: { url: string; title?: string | RegExp }) {
  for (const k of ['og:title', 'og:description', 'og:type', 'og:url', 'og:image', 'og:image:width', 'og:image:height', 'og:image:alt', 'twitter:card']) expect(meta(html, k), `missing <meta ${k}>`).toBeTruthy();
  expect(meta(html, 'og:url')).toBe(o.url);
  expect(meta(html, 'og:type')).toBe('website');
  expect(meta(html, 'twitter:card')).toBe('summary_large_image');
  expect(meta(html, 'og:image')).toMatch(/^https:\/\//);
  expect(meta(html, 'og:image:width')).toBe('1200');
  expect(meta(html, 'og:image:height')).toBe('627');
  if (o.title) expect(meta(html, 'og:title')).toMatch(o.title);
  return meta(html, 'og:image')!;
}

export function expectBasics(html: string) {
  expect(html.trimStart().toLowerCase().startsWith('<!doctype html>'), 'starts with <!DOCTYPE html>').toBe(true);
  expect(html).toMatch(/<meta charset="utf-8">/i);
  expect(meta(html, 'viewport')).toMatch(/width=device-width/);
  expect(meta(html, 'viewport') ?? '', 'zoom must stay allowed').not.toMatch(/user-scalable\s*=\s*no|maximum-scale\s*=\s*1(\.0)?\b/);
  expect(meta(html, 'description')?.length ?? 0).toBeGreaterThan(40);
  expect(link(html, 'icon'), 'favicon').toBeTruthy();
  expect(link(html, 'apple-touch-icon'), 'apple-touch-icon').toBeTruthy();
}
