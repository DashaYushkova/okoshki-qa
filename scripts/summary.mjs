// Turns Playwright's JSON report into a Markdown table for the GitHub Actions run summary.
// Usage: node scripts/summary.mjs results.json >> "$GITHUB_STEP_SUMMARY"
import { readFileSync } from 'node:fs';

const report = JSON.parse(readFileSync(process.argv[2] ?? 'results.json', 'utf8'));
const byProject = new Map();
const bump = (p, k) => {
  const row = byProject.get(p) ?? { passed: 0, failed: 0, flaky: 0, skipped: 0, expectedFail: 0 };
  row[k]++;
  byProject.set(p, row);
};

function walk(suite) {
  for (const spec of suite.specs ?? []) {
    for (const t of spec.tests ?? []) {
      const project = t.projectName || 'default';
      const last = t.results.at(-1)?.status;
      if (t.status === 'skipped') bump(project, 'skipped');
      else if (t.status === 'flaky') bump(project, 'flaky');
      else if (t.status === 'unexpected') bump(project, 'failed');
      else if (t.expectedStatus === 'failed' && last === 'failed') bump(project, 'expectedFail');
      else bump(project, 'passed');
    }
  }
  for (const s of suite.suites ?? []) walk(s);
}
for (const s of report.suites ?? []) walk(s);

const rows = [...byProject.entries()].sort(([a], [b]) => a.localeCompare(b));
const total = rows.reduce((acc, [, r]) => { for (const k in r) acc[k] = (acc[k] ?? 0) + r[k]; return acc; }, {});
const icon = (r) => (r.failed ? '🔴' : r.flaky ? '🟡' : '🟢');
console.log('## okoshki.space regression\n');
console.log('| | Project | Passed | Failed | Flaky | Known issues | Skipped |');
console.log('|---|---|---:|---:|---:|---:|---:|');
for (const [p, r] of rows) console.log(`| ${icon(r)} | ${p} | ${r.passed} | ${r.failed} | ${r.flaky} | ${r.expectedFail} | ${r.skipped} |`);
console.log(`| | **Total** | **${total.passed ?? 0}** | **${total.failed ?? 0}** | **${total.flaky ?? 0}** | **${total.expectedFail ?? 0}** | **${total.skipped ?? 0}** |`);
