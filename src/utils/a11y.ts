import AxeBuilder from '@axe-core/playwright';
import type { Page, TestInfo } from '@playwright/test';

import { KNOWN_A11Y } from '../data/known-issues';

export type AxeOpts = { include?: string; exclude?: string[]; disableRules?: string[]; known?: keyof typeof KNOWN_A11Y; only?: string[] };

/**
 * Runs axe-core with the WCAG 2.0/2.1 A and AA rule sets and returns violations of
 * "serious" or "critical" impact, formatted for a readable assertion message.
 * The full JSON report is attached to the test for the HTML report.
 */
export async function axeViolations(page: Page, testInfo: TestInfo, o: AxeOpts = {}) {
  let builder = new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']);
  if (o.include) builder = builder.include(o.include);
  for (const ex of o.exclude ?? []) builder = builder.exclude(ex);
  const skip = [...(o.disableRules ?? []), ...(o.known ? KNOWN_A11Y[o.known].map((k) => k.rule) : [])];
  if (skip.length && !o.only) builder = builder.disableRules(skip);
  if (o.only) builder = builder.withRules(o.only);
  const results = await builder.analyze();
  await testInfo.attach('axe-results.json', { body: JSON.stringify(results.violations, null, 2), contentType: 'application/json' });
  return results.violations
    .filter((v) => v.impact === 'serious' || v.impact === 'critical')
    .map((v) => `${v.id} (${v.impact}): ${v.help} — ${v.nodes.length} node(s): ${v.nodes.slice(0, 3).map((n) => n.target.join(' ')).join(' | ')}`);
}
