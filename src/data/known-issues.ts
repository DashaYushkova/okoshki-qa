/**
 * Known, accepted defects found by this suite. All the December 2026 ones were fixed on 7 Dec 2026, so the
 * lists are empty; keep the mechanism for the next finding.
 *
 * Each one is filtered out of the general checks (so the suite stays green and keeps catching NEW
 * problems) and has its own `test.fail()` test that will start "unexpectedly passing" the day the
 * defect is fixed — the signal to delete the entry here. See docs/FINDINGS.md.
 */
export type KnownA11yIssue = { rule: string; target?: RegExp; why: string };

export const KNOWN_A11Y: Record<string, KnownA11yIssue[]> = {
  hub: [],
  god: [],
  slovo: [],
  subboty: [],
  itogi: [],
};

/**
 * Layout defects that only show on some engines/screens. `projects` lists where the defect is
 * confirmed, so the matching `test.fail()` runs only there (elsewhere the check simply passes).
 */
export type KnownLayoutIssue = { selector: string; projects: string[]; why: string };

export const KNOWN_LAYOUT = {} satisfies Record<string, KnownLayoutIssue>;

/**
 * Known hanging words (a number or a one- or two-letter word left at a line end, see `hangingWords`).
 * `match` is tested against a report line of the general checks, «<width>px <block>: <word> ⏎ <next word>»;
 * each entry has its own markup test with `expectKnownBug`, so it flips on every machine.
 */
export type KnownHangingIssue = { id: string; match: RegExp; why: string };

const DASH_WHY = 'Б-58: a spaced dash goes to the start of the line, its space is not a no-break one';
export const KNOWN_HANGING: Record<'hub' | 'subboty', KnownHangingIssue[]> = {
  hub: [{ id: 'Б-58', match: /: (А\sфевраль|а\sOkoshki) ⏎ —$/, why: DASH_WHY }],
  subboty: [{ id: 'Б-58', match: /: одно ⏎ —$/, why: DASH_WHY }],
};

/** Report lines of a hanging-words check minus the known issues of `page`. */
export const withoutKnownHanging = (page: keyof typeof KNOWN_HANGING, lines: string[]) =>
  lines.filter((l) => !KNOWN_HANGING[page].some((k) => k.match.test(l)));

/**
 * Analytics the site declares in its privacy note (since 7 Dec 2026): Cloudflare Web Analytics,
 * a cookieless visit counter injected by the Cloudflare proxy in production. Anything else is a regression.
 */
export const DECLARED_ANALYTICS = {
  cloudflare: { hosts: ['static.cloudflareinsights.com'], paths: [/\/cdn-cgi\/rum/] },
};
export const isDeclaredAnalytics = (url: string) =>
  DECLARED_ANALYTICS.cloudflare.hosts.some((h) => url.includes(h)) || DECLARED_ANALYTICS.cloudflare.paths.some((re) => re.test(url));

/**
 * Every known site bug a test expects to fail (Dasha, 8 Dec 2026: she must know each one, and only the ones she
 * approved for production may stay without blocking a release). A test checks it with `expectKnownBug(id, check)` from
 * src/fixtures/test.ts (`expectKnownBug`), around the one assertion that shows the bug; a present bug is noted
 * with a `known-bug-present` annotation. The CI verdict (scripts/verdict.mjs) lets a present bug through only when
 * its entry has `approved`; an unapproved one keeps the verdict red. Keep `approved` to what Dasha said, with the date.
 * Remove the entry once the bug is fixed and its test is a regular check.
 */
export type KnownBug = { title: string; where: 'stand' | 'prod' | 'stand+prod'; approved?: string };

export const KNOWN_BUGS = {
  'П-2': {
    title: '«Итоги»: Tab leaves an open window or the book for the page behind it',
    where: 'stand+prod',
    approved: 'Dasha, 8 Dec 2026: leave «Итоги» as they are until February 2027',
  },
  'Б-61': {
    title: 'Stands hub /test/ (a98b34d): in the new English description of the «Одна привычка» card the book title Atomic Habits is no longer in italics (it was <i> since 809a919, and the calendar page keeps it)',
    where: 'stand',
  },
  'Б-60': {
    title: '«Слово дня», stand: on the 118 px sheets the stand panel leaves, the wrapped copy error «Не получилось | скопировать» spills about 6 px past its plate in the Linux font of CI («Не получилось» is glued and 95 px wide, the plate leaves 76 px)',
    where: 'stand',
  },
  'Б-58': {
    title: 'Russian texts: a spaced dash can start a line (the hub, «Скоро» and «О проекте»; the Saturdays cover), the space before it is not U+00A0',
    where: 'stand+prod',
    approved: 'Dasha, 12 Dec 2026, 23:14 (development chat, recorded 13 Dec, 11:00): «Нет, не приклеивать тире… если за что-нибудь мой глаз зацепится, я тогда скажу поменять, пока что ничего» — not to be fixed until she asks',
  },
} satisfies Record<string, KnownBug>;

export type KnownBugId = keyof typeof KNOWN_BUGS;
