import AxeBuilder from '@axe-core/playwright';
import type { Page, TestInfo } from '@playwright/test';
import { KNOWN_A11Y } from '../data/known-issues';

export type AxeOpts = {
  include?: string;
  exclude?: string[];
  /** Page key in KNOWN_A11Y: its documented issues are filtered out of the result. */
  known?: keyof typeof KNOWN_A11Y;
  /** Run only these rules (used by the known-issue tests themselves). */
  only?: string[];
  /** Attach the axe report to the test. Off for «Итоги», whose markup holds secret text. */
  attach?: boolean;
};

/**
 * Runs axe-core with the WCAG 2.0/2.1 A and AA rule sets and returns violations of
 * "serious" or "critical" impact, formatted for a readable assertion message.
 * The full JSON report is attached to the test for the HTML report.
 */
export async function axeViolations(page: Page, testInfo: TestInfo, o: AxeOpts = {}) {
  let builder = new AxeBuilder({ page });
  builder = o.only ? builder.withRules(o.only) : builder.withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']);
  if (o.include) builder = builder.include(o.include);
  for (const ex of o.exclude ?? []) builder = builder.exclude(ex);
  const results = await builder.analyze();
  if (o.attach !== false) {
    // Rule, impact and selectors only: element HTML could carry calendar text into a public report.
    const safe = results.violations.map((v) => ({ id: v.id, impact: v.impact, help: v.help, helpUrl: v.helpUrl, targets: v.nodes.map((n) => n.target.join(' ')) }));
    await testInfo.attach('axe-results.json', { body: JSON.stringify(safe, null, 2), contentType: 'application/json' });
  }
  const known = o.known ? KNOWN_A11Y[o.known] : [];
  return results.violations
    .filter((v) => v.impact === 'serious' || v.impact === 'critical')
    .map((v) => ({
      ...v,
      nodes: v.nodes.filter((n) => !known.some((k) => k.rule === v.id && (!k.target || k.target.test(n.target.join(' '))))),
    }))
    .filter((v) => v.nodes.length)
    .map((v) => `${v.id} (${v.impact}): ${v.help} — ${v.nodes.length} node(s): ${v.nodes.slice(0, 3).map((n) => n.target.join(' ')).join(' | ')}`);
}
