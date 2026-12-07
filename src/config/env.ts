/**
 * Where the tests point. Defaults to production, so `npx playwright test` checks the live site.
 *
 *   BASE_URL   okoshki.space (the hub and every calendar except «Итоги года»)
 *   ITOGI_URL  «Итоги года», which lives in a separate repository on GitHub Pages
 *
 * For local runs against a checkout of the site, see README → "Running against a local copy".
 */
export const BASE_URL = (process.env.BASE_URL ?? 'https://okoshki.space').replace(/\/$/, '');
export const ITOGI_URL = (process.env.ITOGI_URL ?? 'https://dashayushkova.github.io/itogi/').replace(/\/?$/, '/');

/** Production addresses, used where the site itself hard-codes them (links, canonical, og:url). */
export const PROD_ORIGIN = 'https://okoshki.space';
export const PROD_ITOGI_URL = 'https://dashayushkova.github.io/itogi/';

export const IS_CI = !!process.env.CI;
/** True when the run targets the real production hosts (not a local copy). */
export const IS_LIVE = /^https:\/\/okoshki\.space$/.test(BASE_URL);

/**
 * Spoiler guard. Some checks decode the real (secret) calendar content to prove it isn't broken.
 * They never print it, but they still run only where nobody looks at a DOM trace: in CI,
 * or when you opt in with SPOILER_GUARDED=1.
 */
export const RUN_SPOILER_GUARDED = IS_CI || process.env.SPOILER_GUARDED === '1';
