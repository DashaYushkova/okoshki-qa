import { BASE_URL } from '../config/env';

/**
 * What the production site has released, read from the site itself, so production checks test what is really there
 * (Dasha, 13 Dec 2026, 23:04: production unfrozen; the next release brings the new main page, «Одна привычка» and
 * «Слово дня» with Б-56 and Б-60). Before that release the checks keep testing the old pages; from the first run after
 * it they test the new ones, with no change here. Read once per worker over HTTP (no browser, no visit counted).
 *
 *  - nextHub: the main page is the one of god/hub-next (sections by date: `<div id="rows">`), as on the stands' hub;
 *  - privychka: okoshki.space/odna-privychka/ answers 200;
 *  - slovoCache: the cache name in /slovo-dnya/sw.js (slovo-v14 before the release, slovo-v16 after it);
 *  - cache: the cache version in each calendar's sw.js (0 when there is none), to tell a release from the stand apart.
 */
export type Calendar = 'god' | 'subboty' | 'slovo' | 'privychka';
export type Release = { nextHub: boolean; privychka: boolean; slovoCache: string; cache: Record<Calendar, number> };

const SW: Record<Calendar, string> = { god: '/god-s-soboy/sw.js', subboty: '/subboty/sw.js', slovo: '/slovo-dnya/sw.js', privychka: '/odna-privychka/sw.js' };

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
    const cals = Object.keys(SW) as Calendar[];
    const [hub, hab, ...sws] = await Promise.all([get('/'), get('/odna-privychka/', false), ...cals.map((c) => get(SW[c]))]);
    if (hub.status !== 200) throw new Error(`release(): the main page answered ${hub.status}`);
    const cache = Object.fromEntries(cals.map((c, i) => [c, Number(/-v(\d+)['"]/.exec(sws[i].text)?.[1] ?? 0)])) as Record<Calendar, number>;
    const slovo = sws[cals.indexOf('slovo')].text;
    return { nextHub: /\bid="rows"/.test(hub.text), privychka: hab.status === 200, slovoCache: /slovo-v\d+/.exec(slovo)?.[0] ?? '', cache };
  })();
  return cached;
}

/**
 * Whether production runs a release of the calendar made after 16 Dec 2026, 22:20: its cache is newer than the one in
 * production then. A release copies the stand as it is, so it brings what the stand had by then — for instance the third
 * share button reading «Ещё» / «More» where there is no share sheet (ff880bf) and, on «Офлайн-субботы», the second tap
 * that confirms «Отменить взлёт» and «Вернуться в полёт» (5fc6db4).
 */
const PROD_16_DEC: Record<Calendar, number> = { god: 17, subboty: 1, slovo: 16, privychka: 3 };
export async function releasedAfter16Dec(c: Calendar): Promise<boolean> {
  return (await release()).cache[c] > PROD_16_DEC[c];
}
