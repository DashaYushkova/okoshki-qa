import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import type { Page } from '@playwright/test';
import { BASE_URL } from '../config/env';

/**
 * Upgrade checks (Dasha, 10 Dec 2026): what a visitor entered with the version that is in production now must survive
 * the release of the stand. Data is entered with the released code and placeholder content, then the page is opened
 * with the stand's code and everything must still be there, shown in full and fit on the screen.
 *
 * «The released code» of a calendar is its stand at the stand commit the last release names: the last site commit that
 * changed `<calendar>/index.html` says «… (stand 7e448fd)»; without that note, the stand at the release commit itself.
 * The stand page of that commit is served in place of the current one (one document only, everything else is live),
 * so the content stays placeholders and the storage is the stand's own (`test:` keys). A calendar with no release yet
 * («Одна привычка») is checked against its stand before the last change to it. The site is only read: from the
 * local copy when the tests run against it, otherwise through the GitHub API.
 */
export type Calendar = 'god-s-soboy' | 'slovo-dnya' | 'subboty' | 'itogi' | 'odna-privychka';
/** `mode`: 'release' = the stand the last release of the calendar names; 'previous' = a calendar not released yet
 *  («Одна привычка»): its stand before the last change to it, so every change is checked against the one before. */
export type Released = { release: string; stand: string; html: string; mode: 'release' | 'previous' };

const SITE_REPO = 'okoshki/okoshki.github.io';
const SITE_DIR = resolve(process.env.SITE_DIR ?? '../okoshki.github.io');
const LOCAL = /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(BASE_URL) && existsSync(resolve(SITE_DIR, '.git'));
const cache = new Map<Calendar, Promise<Released>>();

const standOf = (release: string, message: string) => /\(stand ([0-9a-f]{7,40})\)/.exec(message)?.[1] ?? release;

async function fromGit(cal: Calendar): Promise<Released> {
  const git = (...a: string[]) => execFileSync('git', ['-C', SITE_DIR, ...a], { encoding: 'utf8', maxBuffer: 64 << 20 });
  const [release, ...msg] = git('log', '-1', '--format=%H%n%B', '--', `${cal}/index.html`).split('\n');
  if (!release) {
    const prev = git('log', '-2', '--format=%H', '--', `test/${cal}/index.html`).trim().split('\n')[1];
    if (!prev) throw new Error(`${cal} has neither a release nor an earlier stand to compare with`);
    return { release: '', stand: prev.slice(0, 12), html: git('show', `${prev}:test/${cal}/index.html`), mode: 'previous' };
  }
  const stand = standOf(release, msg.join('\n'));
  return { release: release.slice(0, 12), stand: stand.slice(0, 12), html: git('show', `${stand}:test/${cal}/index.html`), mode: 'release' };
}

async function fromApi(cal: Calendar): Promise<Released> {
  const token = process.env.GITHUB_TOKEN ?? process.env.GH_TOKEN;
  const headers: Record<string, string> = { 'X-GitHub-Api-Version': '2022-11-28', ...(token ? { Authorization: `Bearer ${token}` } : {}) };
  const api = `https://api.github.com/repos/${SITE_REPO}`;
  const ref = process.env.SITE_SHA || 'main';
  const r = await fetch(`${api}/commits?path=${cal}/index.html&sha=${ref}&per_page=1`, { headers: { ...headers, Accept: 'application/vnd.github+json' } });
  if (!r.ok) throw new Error(`the last release of ${cal} could not be found (GitHub API ${r.status})`);
  const [c] = (await r.json()) as { sha: string; commit: { message: string } }[];
  let stand: string, mode: Released['mode'] = 'release';
  if (c) stand = standOf(c.sha, c.commit.message);
  else {
    const s = await fetch(`${api}/commits?path=test/${cal}/index.html&sha=${ref}&per_page=2`, { headers: { ...headers, Accept: 'application/vnd.github+json' } });
    if (!s.ok) throw new Error(`the earlier stands of ${cal} could not be listed (GitHub API ${s.status})`);
    const prev = ((await s.json()) as { sha: string }[])[1];
    if (!prev) throw new Error(`${cal} has neither a release nor an earlier stand to compare with`);
    stand = prev.sha; mode = 'previous';
  }
  const f = await fetch(`${api}/contents/test/${cal}/index.html?ref=${stand}`, { headers: { ...headers, Accept: 'application/vnd.github.raw' } });
  if (!f.ok) throw new Error(`the stand ${stand.slice(0, 7)} of ${cal} could not be read (GitHub API ${f.status})`);
  return { release: c ? c.sha.slice(0, 12) : '', stand: stand.slice(0, 12), html: await f.text(), mode };
}

/** The stand page of the version of `cal` that is in production now. Never print `html` (for «Итоги» it holds the questions). */
export function releasedStand(cal: Calendar): Promise<Released> {
  if (!cache.has(cal)) cache.set(cal, LOCAL ? fromGit(cal) : fromApi(cal));
  return cache.get(cal)!;
}

/**
 * Serve the released stand page of `cal` at `path` (the stand's address) until the returned function is called.
 * Only the page document is replaced; scripts, fonts and data files it loads come from the live stand.
 * Use with `test.use({ serviceWorkers: 'block' })`, or the stand's service worker could answer instead.
 */
export async function serveReleased(page: Page, cal: Calendar, path: string): Promise<() => Promise<void>> {
  const { html } = await releasedStand(cal);
  const match = (u: URL) => u.pathname === path || u.pathname === `${path}index.html`;
  let served = 0;
  const handler = (route: import('@playwright/test').Route) => {
    if (route.request().resourceType() !== 'document') return route.fallback();
    served++;
    return route.fulfill({ status: 200, contentType: 'text/html; charset=utf-8', body: html });
  };
  await page.route(match, handler);
  return async () => {
    await page.unroute(match, handler);
    if (!served) throw new Error(`the released ${cal} page was never served: the data was entered with the stand as it is now`);
  };
}

/**
 * What a visitor types, from the plain to the awkward: line breaks, emoji (including joined ones), quotes and
 * angle brackets that must stay text, an unbreakable word, a long link and a long answer.
 * Placeholders only: nothing here comes from the calendars.
 */
export const USER_TEXTS = {
  short: 'Тёплый вечер с семьёй',
  lines: 'Первая строка\nВторая строка\n\nПосле пустой строки — третья',
  symbols: 'Эмодзи 🎄✨👩‍👩‍👧 «ёлочки» "лапки" & <b>не жирный</b> 50 % №1',
  word: 'Длинноесловобезединогопробела'.repeat(6),
  link: `https://example.com/${'очень-длинная-ссылка-'.repeat(6)}конец`,
  long: Array.from({ length: 14 }, (_, i) => `Это предложение номер ${i + 1}, в нём есть запятые, цифры 2027 и обычные слова.`).join(' '),
} as const;
export type TextLabel = keyof typeof USER_TEXTS;

/** Raw `test:` entries of localStorage (the stands' own keys), name → raw string. */
export function standStorage(page: Page): Promise<Record<string, string>> {
  return page.evaluate(() => {
    const ls = localStorage as unknown as Record<string, string>;
    return Object.fromEntries(Object.keys(ls).filter((k) => k.startsWith('test:')).map((k) => [k, ls[k]]));
  });
}

/** Every string inside the stored values (JSON parsed where it parses), to look typed texts up in. */
function storedStrings(snapshot: Record<string, string>): string[] {
  const out: string[] = [];
  const walk = (v: unknown) => {
    if (typeof v === 'string') out.push(v);
    else if (v && typeof v === 'object') Object.values(v).forEach(walk);
  };
  for (const raw of Object.values(snapshot)) {
    try { walk(JSON.parse(raw)); } catch { out.push(raw); }
  }
  return out;
}

/**
 * Compare the storage written by the released code with what the stand's code keeps after opening it.
 * Returns problems as key names and text labels only, never values: keys that disappeared and typed texts
 * that were stored before and are gone or changed now. `skipKeys` are the stands' own clock keys.
 */
export function lostData(before: Record<string, string>, after: Record<string, string>, texts: Partial<Record<TextLabel, string>> | Record<string, string>, skipKeys: RegExp = /stand-(day|off)$/): string[] {
  const out: string[] = [];
  for (const k of Object.keys(before)) if (!skipKeys.test(k) && !(k in after)) out.push(`key ${k} is gone`);
  const was = storedStrings(before), now = storedStrings(after);
  for (const [label, text] of Object.entries(texts)) {
    const stored = (list: string[]) => list.some((s) => s.includes(text));
    if (stored(was) && !stored(now)) out.push(`text «${label}» is no longer stored as typed`);
  }
  return out;
}

/**
 * Elements under `root` that show a visitor's text and do not fit: wider than their box (cut off or scrolling
 * sideways; a one-line input is allowed to) or reaching past the screen edge. Intentional previews cut with an ellipsis or a line clamp are fine.
 * `needles` are the texts to look for (their first 16 characters are enough); results name elements and labels only.
 */
export function unfitText(page: Page, root: string, needles: Record<string, string>): Promise<string[]> {
  const heads = Object.entries(needles).map(([l, t]) => [l, t.replace(/\s+/g, ' ').trim().slice(0, 16)] as const);
  return page.evaluate(({ root, heads }) => {
    const vw = document.documentElement.clientWidth, out: string[] = [];
    const name = (el: Element) => `${el.tagName.toLowerCase()}${el.id ? '#' + el.id : ''}${el.classList.length ? '.' + [...el.classList].join('.') : ''}`;
    for (const r of Array.from(document.querySelectorAll(root))) {
      for (const el of [r, ...Array.from(r.querySelectorAll('*'))] as HTMLElement[]) {
        const field = el instanceof HTMLTextAreaElement || el instanceof HTMLInputElement;
        const own = field ? (el as HTMLTextAreaElement).value : Array.from(el.childNodes).filter((n) => n.nodeType === 3).map((n) => n.textContent).join('');
        const text = own.replace(/\s+/g, ' ');
        const hit = heads.find(([, h]) => h && text.includes(h));
        if (!hit) continue;
        const cs = getComputedStyle(el), box = el.getBoundingClientRect();
        if (cs.display === 'none' || cs.visibility === 'hidden' || box.width === 0) continue;
        const cut = cs.textOverflow === 'ellipsis' || (cs as unknown as Record<string, string>).webkitLineClamp !== 'none' && (cs as unknown as Record<string, string>).webkitLineClamp !== undefined && (cs as unknown as Record<string, string>).webkitLineClamp !== '';
        // a one-line field scrolls its text sideways by design: only its box has to stay on the screen
        if (!cut && !(el instanceof HTMLInputElement) && el.scrollWidth > el.clientWidth + 1) out.push(`«${hit[0]}» in ${name(el)}: ${el.scrollWidth}px of text in a ${el.clientWidth}px box`);
        else if (box.right > vw + 1 || box.left < -1) out.push(`«${hit[0]}» in ${name(el)}: [${Math.round(box.left)}..${Math.round(box.right)}] on a ${vw}px screen`);
      }
    }
    return out;
  }, { root, heads });
}
