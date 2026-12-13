import { BASE_URL } from '../config/env';

/**
 * What the production site has released, read from the site itself, so production checks test what is really there
 * (Dasha, 13 Dec 2026, 23:04: production unfrozen; the next release brings the new main page, «Одна привычка» and
 * «Слово дня» with Б-56 and Б-60). Before that release the checks keep testing the old pages; from the first run after
 * it they test the new ones, with no change here. Read once per worker over HTTP (no browser, no visit counted).
 *
 *  - nextHub: the main page is the one of god/hub-next (sections by date: `<div id="rows">`), as on the stands' hub;
 *  - privychka: okoshki.space/odna-privychka/ answers 200;
 *  - slovoCache: the cache name in /slovo-dnya/sw.js (slovo-v14 before the release, slovo-v16 after it).
 */
export type Release = { nextHub: boolean; privychka: boolean; slovoCache: string };

let cached: Promise<Release> | undefined;

/** `read`: whether to read the body (never for a calendar page: its real content stays unread). */
async function get(path: string, read = true): Promise<{ status: number; text: string }> {
  try {
    const res = await fetch(new URL(path, `${BASE_URL}/`), { redirect: 'manual', headers: { 'cache-control': 'no-cache' } });
    return { status: res.status, text: res.ok && read ? await res.text() : '' };
  } catch {
    return { status: 0, text: '' };
  }
}

export function release(): Promise<Release> {
  cached ??= (async () => {
    const [hub, hab, sw] = await Promise.all([get('/'), get('/odna-privychka/', false), get('/slovo-dnya/sw.js')]);
    if (hub.status !== 200) throw new Error(`release(): the main page answered ${hub.status}`);
    return { nextHub: /\bid="rows"/.test(hub.text), privychka: hab.status === 200, slovoCache: /slovo-v\d+/.exec(sw.text)?.[0] ?? '' };
  })();
  return cached;
}
