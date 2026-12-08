// Reads Playwright's merged JSON report and splits the outcome by environment (stand / production), for the
// release lock and for the notifications. Test titles only, never error messages (they could quote content).
// Usage: node scripts/verdict.mjs results.json
// Env: SITE_SHA (site commit tested), SCOPE (what ran: "full", "affected: …"), RUN_URL.
// Writes: verdict.json, issue-stand.md, issue-prod.md; prints key=value lines for $GITHUB_OUTPUT.
import { readFileSync, writeFileSync } from 'node:fs';

const report = JSON.parse(readFileSync(process.argv[2] ?? 'results.json', 'utf8'));
const NAMES = { hub: 'Главная', 'god-s-soboy': 'Год с собой', 'slovo-dnya': 'Слово дня', subboty: 'Офлайн-субботы', itogi: 'Итоги года' };
const out = { stand: blank(), prod: blank() };
const waits = new Set(); // stand ↔ production: functions waiting for their release (names only)
function blank() { return { failed: new Map(), flaky: new Map(), knownApproved: new Set(), knownUnapproved: new Set(), tests: 0 }; }

function walk(suite, titles) {
  for (const spec of suite.specs ?? []) {
    for (const t of spec.tests ?? []) {
      if (t.status === 'skipped') continue;
      const ann = [...(t.annotations ?? []), ...t.results.flatMap((r) => r.annotations ?? [])];
      const envAnn = ann.find((a) => a.type === 'env')?.description;
      const file = spec.file ?? '';
      const byTitle = /\bproduction\b/i.test(spec.title) && !/same code/i.test(spec.title) ? 'prod' : /\bstands?\b|стенд/i.test(spec.title) ? 'stand' : 'prod';
      const envs = (envAnn || (/\.stand\.|stand\.spec/.test(file) ? 'stand' : byTitle)).split('+');
      const folder = file.split('/').at(-2) ?? '';
      const cal = NAMES[folder] ?? folder;
      const title = [...titles, spec.title].filter(Boolean).join(' › ');
      const key = `${cal}: ${title}`;
      const bugs = ann.filter((a) => a.type === 'known-bug').map((a) => a.description);
      const approved = new Set(ann.filter((a) => a.type === 'known-bug-approved').map((a) => a.description.split(':')[0]));
      for (const a of ann) if (a.type === 'waits-for-release' && a.description !== '—') waits.add(`${cal}: ${a.description}`);
      const last = t.results.at(-1)?.status;
      for (const e of envs) {
        const o = out[e];
        if (!o) continue;
        o.tests++;
        const add = (m) => m.set(key, [...(m.get(key) ?? []), t.projectName]);
        if (t.status === 'unexpected') add(o.failed);
        else if (t.status === 'flaky') add(o.flaky);
        else {
          // a known bug is present when its pinned check failed (expectKnownBug) or, for an old-style test.fail, the test failed as expected
          const present = ann.filter((a) => a.type === 'known-bug-present').map((a) => a.description);
          if (t.expectedStatus === 'failed' && last === 'failed') present.push(...bugs);
          for (const b of new Set(present)) (approved.has(b) ? o.knownApproved : o.knownUnapproved).add(b);
        }
      }
    }
  }
  for (const s of suite.suites ?? []) walk(s, suite.title && !suite.title.endsWith('.ts') ? [...titles, suite.title] : titles);
}
for (const s of report.suites ?? []) walk(s, []);

const verdictOf = (o) => (o.tests === 0 ? 'not run' : o.failed.size || o.knownUnapproved.size ? 'red' : 'green');
const list = (m) => [...m.entries()].map(([k, ps]) => `- ${k} (${[...new Set(ps)].join(', ')})`).join('\n');
const verdict = {
  waitsForRelease: null,
  site: (process.env.SITE_SHA || '').slice(0, 12) || null,
  scope: process.env.SCOPE || 'full',
  run: process.env.RUN_URL || null,
  at: new Date().toISOString(),
};
for (const e of ['stand', 'prod']) {
  const o = out[e];
  verdict[e] = {
    verdict: verdictOf(o),
    failed: o.failed.size,
    flaky: o.flaky.size,
    knownBugsApproved: [...o.knownApproved],
    knownBugsNotApproved: [...o.knownUnapproved],
  };
  const where = e === 'stand' ? 'СТЕНД' : 'ПРОД';
  const cals = [...new Set([...o.failed.keys()].map((k) => k.split(':')[0]))].join(', ');
  const parts = [
    `**${where}** · ${verdictOf(o) === 'red' ? '🔴 красное' : verdictOf(o) === 'green' ? '🟢 зелёное' : 'не проверялся'}`,
    verdict.site ? `Коммит сайта: https://github.com/okoshki/okoshki.github.io/commit/${verdict.site}` : '',
    `Что прогоняли: ${verdict.scope}`,
    o.failed.size ? `\n**Упали (${o.failed.size}):**\n${list(o.failed)}` : '',
    o.knownUnapproved.size ? `\n**Известные баги без одобрения Даши (блокируют прод):** ${[...o.knownUnapproved].join(', ')}` : '',
    o.flaky.size ? `\n**Нестабильные (прошли со второй попытки, не блокируют, QA разбирается):**\n${list(o.flaky)}` : '',
    o.knownApproved.size ? `\nИзвестные и одобренные (не блокируют): ${[...o.knownApproved].join(', ')}` : '',
    e === 'stand' && waits.size ? `\nЕсть на стенде, ещё нет в проде (по названиям функций): ${[...waits].join('; ')}` : '',
    verdict.run ? `\nПрогон: ${verdict.run}` : '',
  ];
  writeFileSync(`issue-${e}.md`, parts.filter(Boolean).join('\n') + '\n');
  console.log(`${e}=${verdictOf(o)}`);
  console.log(`${e}_title=${where}${cals ? ' · ' + cals : ''} · ${o.failed.size ? `упало ${o.failed.size}` : 'известные баги без одобрения'}`);
}
verdict.waitsForRelease = [...waits];
writeFileSync('verdict.json', JSON.stringify(verdict, null, 2) + '\n');
