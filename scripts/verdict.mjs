// Reads Playwright's merged JSON report and splits the outcome by environment (stand / production), for the
// release lock and for the notifications. Test titles only, never error messages (they could quote content).
// Usage: node scripts/verdict.mjs results.json
// Env: SITE_SHA (site commit tested), SCOPE (what ran: "full", "affected: …"), RUN_URL,
//      EXPECTED_PROJECTS (JSON list of devices that must report), STATIC_EXPECTED ("true": the HTTP checks too),
//      MISSING_PARTS (comma list of halves of split devices that sent nothing, e.g. "iphone-15 (2/2)"),
//      BASE_VERDICT (path to the verdict of the site commit this run was scoped against, if any),
//      TESTED (the test folders that ran, e.g. "tests/hub tests/slovo-dnya"; empty or "all" for everything).
// A run that tested only some folders carries over what was red in the others (from BASE_VERDICT): a verdict is
// always about the whole stand, so a hub-only run can never turn a stand with an open «Слово дня» bug green.
// Writes: verdict.json, issue-stand.md, issue-prod.md; prints key=value lines for $GITHUB_OUTPUT.
import { readFileSync, writeFileSync } from 'node:fs';

const report = JSON.parse(readFileSync(process.argv[2] ?? 'results.json', 'utf8'));
const NAMES = { hub: 'Главная', 'god-s-soboy': 'Год с собой', 'slovo-dnya': 'Слово дня', subboty: 'Офлайн-субботы', itogi: 'Итоги года', 'odna-privychka': 'Одна привычка', gate: 'Замок выкладки' };
const out = { stand: blank(), prod: blank() };
const waits = new Set(); // stand ↔ production: functions waiting for their release (names only)
const seenProjects = new Set(); // devices that reported any result
function blank() { return { failed: new Map(), flaky: new Map(), knownApproved: new Set(), knownUnapproved: new Set(), tests: 0, red: new Map(), carried: [] }; }
const redAdd = (o, folder, reason) => o.red.set(folder, new Set([...(o.red.get(folder) ?? []), reason]));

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
      seenProjects.add(t.projectName);
      for (const e of envs) {
        const o = out[e];
        if (!o) continue;
        o.tests++;
        const add = (m) => m.set(key, [...(m.get(key) ?? []), t.projectName]);
        if (t.status === 'unexpected') { add(o.failed); redAdd(o, folder, 'failed'); }
        else if (t.status === 'flaky') add(o.flaky);
        else {
          // a known bug is present when its pinned check failed (expectKnownBug) or, for an old-style test.fail, the test failed as expected
          const present = ann.filter((a) => a.type === 'known-bug-present').map((a) => a.description);
          if (t.expectedStatus === 'failed' && last === 'failed') present.push(...bugs);
          for (const b of new Set(present)) {
            if (approved.has(b)) o.knownApproved.add(b);
            else { o.knownUnapproved.add(b); redAdd(o, folder, b); }
          }
        }
      }
    }
  }
  for (const s of suite.suites ?? []) walk(s, suite.title && !suite.title.endsWith('.ts') ? [...titles, suite.title] : titles);
}
for (const s of report.suites ?? []) walk(s, []);

// carry over what was red in the folders this run did not test
const tested = (process.env.TESTED || '').trim().split(/\s+/).filter(Boolean).map((p) => p.replace(/^tests\//, '').replace(/\/$/, ''));
const partial = tested.length > 0 && !tested.includes('all');
let base = null;
try { if (process.env.BASE_VERDICT) base = JSON.parse(readFileSync(process.env.BASE_VERDICT, 'utf8')); } catch { base = null; }
// paused suites (PAUSED_SUITES in playwright.config.ts) do not run, so what was red in them is not carried over either:
// otherwise one old red run of a paused suite would keep every later stand verdict red
let paused = [];
try {
  const cfg = readFileSync(new URL('../playwright.config.ts', import.meta.url), 'utf8');
  const m = /PAUSED_SUITES(?:\s*:\s*[^=]+)?\s*=\s*\[([^\]]*)\]/.exec(cfg);
  paused = m ? [...m[1].matchAll(/'([^']+)'/g)].map((x) => x[1]) : [];
} catch { paused = []; }
if (partial && base) {
  for (const e of ['stand', 'prod']) {
    const b = base[e];
    if (!b || b.verdict !== 'red') continue;
    const o = out[e];
    const from = base.site ? ` (${base.site.slice(0, 7)})` : '';
    if (b.redSuites) {
      for (const [folder, reasons] of Object.entries(b.redSuites)) {
        if (tested.includes(folder)) continue; // tested again now: this run's result stands
        if (paused.includes(folder)) continue; // paused: not tested now, not carried over
        for (const r of reasons) { redAdd(o, folder, r); if (r !== 'failed') o.knownUnapproved.add(r); }
        o.carried.push(`${NAMES[folder] ?? folder}${from}: ${reasons.map((r) => (r === 'failed' ? 'упавшие тесты' : r)).join(', ')}`);
      }
    } else {
      // an older verdict without per-folder detail: keep it red as a whole until a full run
      for (const r of b.knownBugsNotApproved ?? []) o.knownUnapproved.add(r);
      redAdd(o, '*', 'earlier red verdict');
      o.carried.push(`всё, что было красным${from}: ${[...(b.knownBugsNotApproved ?? []), b.failed ? `упало ${b.failed}` : ''].filter(Boolean).join(', ') || 'красное'}`);
    }
  }
}

// 11 Dec 2026: two WebKit jobs hit the 40-minute limit, were cancelled and sent no report, and the verdict came out
// green from the other 13 devices. A device that was supposed to run and reported nothing keeps the verdict red.
let missing = [];
try {
  const expected = [...JSON.parse(process.env.EXPECTED_PROJECTS || '[]'), ...(process.env.STATIC_EXPECTED === 'true' ? ['static'] : [])];
  missing = expected.filter((p) => !seenProjects.has(p));
  // a WebKit device runs in two halves since 14 Dec 2026: a half that sent nothing counts too («iphone-15 (2/2)»),
  // unless its whole device is already missing
  const parts = (process.env.MISSING_PARTS || '').split(',').map((x) => x.trim()).filter(Boolean);
  missing.push(...parts.filter((x) => !missing.includes(x.replace(/ \(.*\)$/, ''))));
} catch { missing = []; }
if (missing.length) for (const e of ['stand', 'prod']) redAdd(out[e], '*', `не досчитали: ${missing.join(', ')}`);

const verdictOf = (o) => (o.tests === 0 && !o.red.size ? 'not run' : o.failed.size || o.knownUnapproved.size || o.red.size ? 'red' : 'green');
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
    redSuites: Object.fromEntries([...o.red.entries()].map(([k, v]) => [k, [...v]])),
    carried: o.carried,
    ...(missing.length ? { missingDevices: missing } : {}),
  };
  const where = e === 'stand' ? 'СТЕНД' : 'ПРОД';
  const cals = [...new Set([...o.failed.keys()].map((k) => k.split(':')[0]))].join(', ');
  const parts = [
    `**${where}** · ${verdictOf(o) === 'red' ? '🔴 красное' : verdictOf(o) === 'green' ? '🟢 зелёное' : 'не проверялся'}`,
    verdict.site ? `Коммит сайта: https://github.com/okoshki/okoshki.github.io/commit/${verdict.site}` : '',
    `Что прогоняли: ${verdict.scope}`,
    o.failed.size ? `\n**Упали (${o.failed.size}):**\n${list(o.failed)}` : '',
    missing.length ? `\n**Не досчитали (нет результатов, прогон оборвался):** ${missing.join(', ')}` : '',
    o.knownUnapproved.size ? `\n**Известные баги без одобрения Даши (блокируют прод):** ${[...o.knownUnapproved].join(', ')}` : '',
    o.carried.length ? `\n**Не перепроверялось в этом прогоне, остаётся красным с прошлого раза:** ${o.carried.join('; ')}` : '',
    o.flaky.size ? `\n**Нестабильные (прошли со второй попытки, не блокируют, QA разбирается):**\n${list(o.flaky)}` : '',
    o.knownApproved.size ? `\nИзвестные и одобренные (не блокируют): ${[...o.knownApproved].join(', ')}` : '',
    e === 'stand' && waits.size ? `\nЕсть на стенде, ещё нет в проде (по названиям функций): ${[...waits].join('; ')}` : '',
    verdict.run ? `\nПрогон: ${verdict.run}` : '',
  ];
  writeFileSync(`issue-${e}.md`, parts.filter(Boolean).join('\n') + '\n');
  console.log(`${e}=${verdictOf(o)}`);
  console.log(`${e}_title=${where}${cals ? ' · ' + cals : ''} · ${o.failed.size ? `упало ${o.failed.size}` : missing.length ? `не досчитали: ${missing.join(', ')}` : 'известные баги без одобрения'}`);
}
verdict.waitsForRelease = [...waits];
writeFileSync('verdict.json', JSON.stringify(verdict, null, 2) + '\n');
