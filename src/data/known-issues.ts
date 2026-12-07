/**
 * Known, accepted defects found by this suite.
 *
 * Each one is excluded from the general checks (so the suite stays green and keeps catching NEW
 * problems) and has its own `test.fail()` test that will start "unexpectedly passing" the day the
 * defect is fixed — the signal to delete the entry here. See docs/FINDINGS.md.
 */
export type KnownA11yIssue = { rule: string; why: string };

/** WCAG 2.5.3 Label in Name: buttons whose visible text is not part of their accessible name. */
const LABEL_IN_NAME: KnownA11yIssue = {
  rule: 'label-content-name-mismatch',
  why: 'RU/EN buttons are named "Русский"/"English" and month tabs "Январь" while showing "RU"/"EN"/"Янв" (WCAG 2.5.3)',
};

export const KNOWN_A11Y: Record<string, KnownA11yIssue[]> = {
  hub: [],
  god: [LABEL_IN_NAME],
  slovo: [],
  subboty: [],
  itogi: [],
};
