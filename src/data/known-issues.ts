/**
 * Known, accepted defects found by this suite. All the December 2026 ones were fixed on 7 Dec 2026, so the
 * lists are empty; keep the mechanism for the next finding.
 *
 * Each one is filtered out of the general checks (so the suite stays green and keeps catching NEW
 * problems) and has its own `test.fail()` test that will start "unexpectedly passing" the day the
 * defect is fixed — the signal to delete the entry here. See docs/FINDINGS.md.
 */
export type KnownA11yIssue = { rule: string; target?: RegExp; why: string };

/** WCAG 2.5.3 Label in Name: the envelope in the seat pocket is named «Достать конверт» but shows «рейс 01» (since 7 Dec 2026). */
const ENVELOPE_NAME: KnownA11yIssue = {
  rule: 'label-content-name-mismatch',
  target: /\.env/,
  why: 'button.env is named "Достать конверт" while it shows "рейс 01"',
};

export const KNOWN_A11Y: Record<string, KnownA11yIssue[]> = {
  hub: [],
  god: [],
  slovo: [],
  subboty: [ENVELOPE_NAME],
  itogi: [],
};

/**
 * Layout defects that only show on some engines/screens. `projects` lists where the defect is
 * confirmed, so the matching `test.fail()` runs only there (elsewhere the check simply passes).
 */
export type KnownLayoutIssue = { selector: string; projects: string[]; why: string };

export const KNOWN_LAYOUT = {} satisfies Record<string, KnownLayoutIssue>;

/**
 * Analytics the site declares in its privacy note (since 7 Dec 2026): Cloudflare Web Analytics,
 * a cookieless visit counter injected by the Cloudflare proxy in production. Anything else is a regression.
 */
export const DECLARED_ANALYTICS = {
  cloudflare: { hosts: ['static.cloudflareinsights.com'], paths: [/\/cdn-cgi\/rum/] },
};
export const isDeclaredAnalytics = (url: string) =>
  DECLARED_ANALYTICS.cloudflare.hosts.some((h) => url.includes(h)) || DECLARED_ANALYTICS.cloudflare.paths.some((re) => re.test(url));
