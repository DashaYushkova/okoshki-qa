import { test, expect } from '@playwright/test'; // no browser, no site: the release lock's own logic
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

/**
 * The release lock (Б-27, site 5615ec0): scripts/verdict.mjs turns a Playwright report into the verdict the site's
 * deploy reads from gate/verdicts.json. Until now nothing checked the script or the file (audit item 5,
 * 12 Dec 2026). Here it runs on small sample reports; titles only, like the real reports.
 */
const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const SCRIPT = join(ROOT, 'scripts/verdict.mjs');
type T = { file: string; title: string; project?: string; status?: 'expected' | 'unexpected' | 'flaky'; ann?: { type: string; description: string }[] };
const DEVICES = ['desktop-chrome', 'pixel-7'];

/** A merged Playwright JSON report with one spec per entry. */
const report = (tests: T[]) => ({
  suites: tests.map((t) => ({
    title: t.file, file: t.file, specs: [], suites: [{
      title: 'Suite', file: t.file, suites: [],
      specs: [{
        title: t.title, file: t.file,
        tests: (t.project ? [t.project] : DEVICES).map((p) => ({
          projectName: p, status: t.status ?? 'expected', expectedStatus: 'passed', annotations: [],
          results: [{ status: t.status === 'unexpected' ? 'failed' : 'passed', annotations: t.ann ?? [] }],
        })),
      }],
    }],
  })),
});

type Verdict = { site: string; scope: string; stand: Env; prod: Env };
type Env = { verdict: string; failed: number; knownBugsApproved: string[]; knownBugsNotApproved: string[]; redSuites: Record<string, string[]>; carried: string[]; missingDevices?: string[] };

/** Run the script in a scratch folder; returns verdict.json, the printed lines and the two issue texts. */
function run(tests: T[], env: Record<string, string> = {}, base?: unknown) {
  const dir = mkdtempSync(join(tmpdir(), 'verdict-'));
  writeFileSync(join(dir, 'results.json'), JSON.stringify(report(tests)));
  if (base) writeFileSync(join(dir, 'base.json'), JSON.stringify(base));
  const stdout = execFileSync(process.execPath, [SCRIPT, 'results.json'], {
    cwd: dir, encoding: 'utf8',
    env: { PATH: process.env.PATH ?? '', SITE_SHA: 'abcdef1234567890', SCOPE: 'full', EXPECTED_PROJECTS: JSON.stringify(DEVICES), ...(base ? { BASE_VERDICT: join(dir, 'base.json') } : {}), ...env },
  });
  return {
    v: JSON.parse(readFileSync(join(dir, 'verdict.json'), 'utf8')) as Verdict,
    out: Object.fromEntries(stdout.trim().split('\n').map((l) => [l.slice(0, l.indexOf('=')), l.slice(l.indexOf('=') + 1)])),
    stand: readFileSync(join(dir, 'issue-stand.md'), 'utf8'),
  };
}

const STAND = 'slovo-dnya/slovo.stand.copy.spec.ts';
const PROD = 'slovo-dnya/slovo.live.spec.ts';
const ok = (file: string, title = 'a check'): T => ({ file, title });

test.describe('Release lock · the verdict script @smoke', () => {
  test('everything passed on every device: stand and production green, the site commit in 12 characters', () => {
    const { v, out } = run([ok(STAND), ok(PROD)]);
    expect(v.site).toBe('abcdef123456');
    expect([v.stand.verdict, v.prod.verdict, out.stand, out.prod]).toEqual(['green', 'green', 'green', 'green']);
  });

  test('a failed stand test turns the stand red, not production, and names its calendar', () => {
    const { v, stand } = run([{ ...ok(STAND), status: 'unexpected' }, ok(PROD)]);
    expect(v.stand.verdict).toBe('red');
    expect(v.stand.failed).toBe(1);
    expect(v.stand.redSuites).toEqual({ 'slovo-dnya': ['failed'] });
    expect(v.prod.verdict).toBe('green');
    expect(stand).toContain('Слово дня');
  });

  test('nothing ran for an environment: «not run», never green', () => {
    expect(run([ok(STAND)]).v.prod.verdict).toBe('not run');
  });

  test('a flaky test does not turn anything red', () => {
    expect(run([{ ...ok(STAND), status: 'flaky' }]).v.stand.verdict).toBe('green');
  });

  test('a known bug that is present: green when Dasha approved it, red when not', () => {
    const approved = run([{ ...ok(STAND), ann: [{ type: 'known-bug', description: 'Б-1' }, { type: 'known-bug-approved', description: 'Б-1: Dasha, today' }, { type: 'known-bug-present', description: 'Б-1' }] }]).v.stand;
    expect(approved.verdict).toBe('green');
    expect(approved.knownBugsApproved).toEqual(['Б-1']);
    const unapproved = run([{ ...ok(STAND), ann: [{ type: 'known-bug', description: 'Б-2' }, { type: 'known-bug-present', description: 'Б-2' }] }]).v.stand;
    expect(unapproved.verdict).toBe('red');
    expect(unapproved.knownBugsNotApproved).toEqual(['Б-2']);
  });

  test('a device that was expected and reported nothing keeps the verdict red', () => {
    const { v } = run([{ ...ok(STAND), project: 'desktop-chrome' }]);
    expect(v.stand.verdict).toBe('red');
    expect(v.stand.missingDevices).toEqual(['pixel-7']);
  });

  // 14 Dec 2026: WebKit devices run in two halves (--shard); a half that sent nothing is as bad as a whole device
  test('…and so does a half of a split device that sent nothing; a whole missing device is named once', () => {
    const half = run([ok(STAND)], { MISSING_PARTS: 'iphone-15 (2/2)' }).v.stand;
    expect(half.verdict).toBe('red');
    expect(half.missingDevices).toEqual(['iphone-15 (2/2)']);
    const both = run([{ ...ok(STAND), project: 'desktop-chrome' }], { MISSING_PARTS: 'pixel-7 (1/2),pixel-7 (2/2)' }).v.stand;
    expect(both.missingDevices).toEqual(['pixel-7']);
  });

  test('…and so do the HTTP checks when they were expected', () => {
    expect(run([ok(STAND)], { STATIC_EXPECTED: 'true' }).v.stand.missingDevices).toEqual(['static']);
  });

  test('a run of some folders carries over what was red in the others, but not what it tested again', () => {
    const base = {
      site: '1111111aaaaa',
      stand: { verdict: 'red', failed: 2, knownBugsNotApproved: ['Б-9'], redSuites: { subboty: ['failed'], 'slovo-dnya': ['Б-9'] } },
      prod: { verdict: 'green', redSuites: {} },
    };
    const { v } = run([ok(STAND), ok(PROD)], { TESTED: 'tests/slovo-dnya', SCOPE: 'affected: tests/slovo-dnya' }, base);
    expect(v.stand.verdict).toBe('red');
    expect(Object.keys(v.stand.redSuites)).toEqual(['subboty']);
    expect(v.stand.knownBugsNotApproved).toEqual([]);
    expect(v.stand.carried.join(' ')).toContain('Офлайн-субботы');
    expect(v.prod.verdict).toBe('green');
  });

  test('a full run carries nothing over', () => {
    const base = { site: '1111111aaaaa', stand: { verdict: 'red', redSuites: { subboty: ['failed'] } }, prod: { verdict: 'green', redSuites: {} } };
    expect(run([ok(STAND)], { TESTED: '' }, base).v.stand.verdict).toBe('green');
  });

  test('every calendar folder has a name in the notifications, «Одна привычка» too', () => {
    for (const [folder, name] of [['hub', 'Главная'], ['god-s-soboy', 'Год с собой'], ['slovo-dnya', 'Слово дня'], ['subboty', 'Офлайн-субботы'], ['itogi', 'Итоги года'], ['odna-privychka', 'Одна привычка'], ['gate', 'Замок выкладки']])
      expect(run([{ ...ok(`${folder}/x.stand.spec.ts`), status: 'unexpected' }]).stand, folder).toContain(name);
  });
});

test.describe('Release lock · gate/verdicts.json @smoke', () => {
  const file = JSON.parse(readFileSync(join(ROOT, 'gate/verdicts.json'), 'utf8')) as Record<string, Verdict>;

  test('one entry per site commit, keyed by its first 12 characters, with a verdict for the stand and production', () => {
    const keys = Object.keys(file);
    expect(keys.length).toBeGreaterThan(0);
    for (const k of keys) {
      expect(k, k).toMatch(/^[0-9a-f]{12}$/);
      const v = file[k];
      expect(v.site, k).toBe(k);
      for (const e of ['stand', 'prod'] as const) {
        expect(['green', 'red', 'not run'], `${k} ${e}`).toContain(v[e].verdict);
        expect(Array.isArray(v[e].knownBugsNotApproved), `${k} ${e}`).toBe(true);
      }
    }
  });

  test('a green verdict never lists an unapproved known bug or a failed test', () => {
    for (const [k, v] of Object.entries(file))
      for (const e of ['stand', 'prod'] as const)
        if (v[e].verdict === 'green') {
          expect(v[e].knownBugsNotApproved, `${k} ${e}`).toEqual([]);
          expect(v[e].failed, `${k} ${e}`).toBe(0);
        }
  });
});
