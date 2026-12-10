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
 * each entry has its own `test.fail()` test that checks the markup, so it flips on every machine.
 */
export type KnownHangingIssue = { id: string; match: RegExp; why: string };

export const KNOWN_HANGING: Record<'hub', KnownHangingIssue[]> = {
  hub: [],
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
  'Б-45': {
    title: '«Офлайн-субботы»: a long word without spaces runs out of its logbook answer and baggage tag',
    where: 'stand+prod',
  },
  'Б-46': {
    title: '«Офлайн-субботы»: «Изменить» does not fit its button on a finished flight at 320 px',
    where: 'stand+prod',
  },
  'Б-47': {
    title: '«Итоги» and «Год с собой»: yesterday’s window has no › to today’s window until today’s is opened',
    where: 'stand+prod',
  },
  'Б-48': {
    title: '«Одна привычка»: the «Изменить привычку» sheet traps Tab among its buttons only, its two fields cannot be reached again',
    where: 'stand',
  },
  'П-4': {
    title: '«Одна привычка»: a check-in label wraps as «По / минимуму», «Не / вышло» on a narrow screen (hanging short word)',
    where: 'stand',
  },
  'Б-49': {
    title: '«Офлайн-субботы»: opened again half-way through the logbook, it starts again from the first question (answers kept)',
    where: 'stand+prod',
  },
  'Б-50': {
    title: 'Reminder files: long lines are not folded at 75 octets (A Year With Yourself, Saturdays), no CRLF after the last line (Saturdays, One Habit)',
    where: 'stand+prod',
  },
} satisfies Record<string, KnownBug>;

export type KnownBugId = keyof typeof KNOWN_BUGS;
