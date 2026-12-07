/**
 * Known, accepted defects found by this suite.
 *
 * Each one is filtered out of the general checks (so the suite stays green and keeps catching NEW
 * problems) and has its own `test.fail()` test that will start "unexpectedly passing" the day the
 * defect is fixed — the signal to delete the entry here. See docs/FINDINGS.md.
 */
export type KnownA11yIssue = { rule: string; target?: RegExp; why: string };

/** WCAG 2.5.3 Label in Name: buttons whose visible text is not part of their accessible name. */
const LABEL_IN_NAME: KnownA11yIssue = {
  rule: 'label-content-name-mismatch',
  why: 'RU/EN buttons are named "Русский"/"English" and month tabs "Январь" while showing "RU"/"EN"/"Янв" (WCAG 2.5.3)',
};

/** WCAG 1.4.3 Contrast: white text on the airline-red primary buttons is about 3.6:1 (needs 4.5:1). */
const RED_BUTTON_CONTRAST: KnownA11yIssue = {
  rule: 'color-contrast',
  target: /\.btn|\.wide|data-act=/,
  why: 'White 16 px text on #e8453c is ~3.6:1, below the 4.5:1 AA minimum',
};

/** WCAG 1.4.3 Contrast: small grey captions (#6a6478) on the beige pass paper. */
const MUTED_ON_PAPER: KnownA11yIssue = {
  rule: 'color-contrast',
  target: /\.seat|\.fig2/,
  why: 'Seat label and statistics captions in #6a6478 on #e9e1d2 fall below 4.5:1',
};

/** WCAG 2.5.3 Label in Name: the stacked boarding passes are a button named only "Мои посадочные талоны". */
const DECK_NAME: KnownA11yIssue = {
  rule: 'label-content-name-mismatch',
  target: /\.deck/,
  why: 'The pass stack button shows pass text but is named "Мои посадочные талоны"',
};

/** WCAG 2.5.3 Label in Name on «Итоги» doors. The author plans the fix for January 2027, in the copy
 *  at okoshki.space/itogi/ (the original at dashayushkova.github.io/itogi/ is never changed). */
const ITOGI_DOOR_NAMES: KnownA11yIssue = {
  rule: 'label-content-name-mismatch',
  target: /data-d=/,
  why: 'Door buttons are named "Окно N, откроется N декабря" while their visible text differs (fix planned for January 2027)',
};

export const KNOWN_A11Y: Record<string, KnownA11yIssue[]> = {
  hub: [],
  god: [LABEL_IN_NAME],
  slovo: [],
  subboty: [RED_BUTTON_CONTRAST, MUTED_ON_PAPER, DECK_NAME],
  itogi: [ITOGI_DOOR_NAMES],
};

/**
 * Layout defects that only show on some engines/screens. `projects` lists where the defect is
 * confirmed, so the matching `test.fail()` runs only there (elsewhere the check simply passes).
 */
export type KnownLayoutIssue = { selector: string; projects: string[]; why: string };

export const KNOWN_LAYOUT = {
  /** «Календари для рефлексии»: "для рефлексии" is glued with a no-break space and is ~5 px too wide at 320 px in Safari. */
  hubTitle320: { selector: 'h1', projects: ['iphone-se', 'galaxy-s9'], why: 'The RU heading overflows 320 px screens (Safari and Chrome) by ~5 px (horizontal scroll)' },
  /** «Слово дня»: the centred hint box under the pad is ~390 px wide, so the page is wider than small screens. */
  slovoHint: { selector: '#hint', projects: ['iphone-se', 'iphone-se-3', 'galaxy-s9', 'galaxy-s24'], why: 'The hint box under the pad is ~390 px wide, making the page wider than 320–375 px screens' },
  /** «Слово дня»: on 320–360 px Android screens the EN button is pushed (partly) off the right edge. */
  slovoLang320: { selector: '#lang', projects: ['galaxy-s9', 'galaxy-s24'], why: 'On 320–360 px Android screens the too-wide hint stretches the page and pushes the EN button off-screen; at 320 px English cannot be chosen' },
  /**
   * «Слово дня» at 320 px in Chrome: because the page is wider than the screen, Chrome zooms it out and
   * Playwright's emulated taps land a few pixels off (on the neighbouring element). Not a separate defect,
   * a consequence of the two above; tests there press buttons by dispatching the click (SlovoPage.press).
   */
  slovoZoomedOut: { selector: 'html', projects: ['galaxy-s9'], why: 'The over-wide page is zoomed out, so emulated taps miss their target' },
} satisfies Record<string, KnownLayoutIssue>;

/**
 * Analytics the site declares in its privacy note (since 7 Dec 2026): Cloudflare Web Analytics,
 * a cookieless visit counter injected by the Cloudflare proxy in production. Anything else is a regression.
 */
export const DECLARED_ANALYTICS = {
  cloudflare: { hosts: ['static.cloudflareinsights.com'], paths: [/\/cdn-cgi\/rum/] },
};
export const isDeclaredAnalytics = (url: string) =>
  DECLARED_ANALYTICS.cloudflare.hosts.some((h) => url.includes(h)) || DECLARED_ANALYTICS.cloudflare.paths.some((re) => re.test(url));
