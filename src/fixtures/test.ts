import { test as base, expect, type APIRequestContext, type Page, type Request } from '@playwright/test';
import { BASE_URL } from '../config/env';
import { isDeclaredAnalytics, KNOWN_BUGS, type KnownBugId } from '../data/known-issues';
import { GOOGLE_FONTS } from '../data/routes';
import { blockVisitCounter, visitsSent } from '../utils/visits';

/**
 * Project-wide test fixtures.
 *
 * - consoleGuard (automatic): fails a test that passed its own assertions but made the page log
 *   a JS error or an uncaught exception. Opt out per test with `test.use({ allowConsoleErrors: [...] })`.
 * - network (automatic): records every request, so privacy tests can assert who the page talks to.
 * - clipboard: records what the page copies, in every browser (WebKit has no clipboard read API).
 * - context: the site's visit counter is answered inside the browser and never reaches Cloudflare
 *   (src/utils/visits.ts; Dasha, 12 Dec 2026); a counter response from the real server fails the test.
 * - env (automatic): notes which environment a test touched, from the pages it opened and the URLs it fetched:
 *   the stands (/test/…) or production. It becomes an `env` annotation (stand, prod or stand+prod), so CI can
 *   report stand and production failures separately (scripts/verdict.mjs).
 */
export type ConsoleEntry = { type: 'console' | 'pageerror'; text: string; url: string };

export class NetworkLog {
  readonly requests: Request[] = [];
  readonly failures: { url: string; error: string }[] = [];
  readonly badStatus: { url: string; status: number }[] = [];

  hosts(): string[] {
    return [...new Set(this.requests.map((r) => new URL(r.url()).hostname))];
  }
  /** Hosts other than the page's own origin and the allowed list (data:/blob: are local). */
  foreignHosts(ownHosts: string[], allowed: string[] = GOOGLE_FONTS): string[] {
    return this.hosts().filter((h) => h && !ownHosts.includes(h) && !allowed.includes(h));
  }
  /** Requests that send data out (anything but GET/HEAD). */
  outgoingWrites(): Request[] {
    return this.requests.filter((r) => !['GET', 'HEAD'].includes(r.method()));
  }
}

export class ClipboardSpy {
  constructor(private readonly page: Page) {}
  /** Everything the page has copied so far, oldest first. */
  async texts(): Promise<string[]> {
    return this.page.evaluate(() => (window as unknown as { __copied?: string[] }).__copied ?? []);
  }
  async last(): Promise<string | undefined> {
    return (await this.texts()).at(-1);
  }
}

type Options = { allowConsoleErrors: (string | RegExp)[]; pageSnapshotOnFailure: boolean };
type Fixtures = { consoleGuard: ConsoleEntry[]; network: NetworkLog; clipboard: ClipboardSpy; env: Set<string>; pageSnapshotGuard: void };

const SITE_HOSTS = new Set([new URL(BASE_URL).host, 'okoshki.space', 'www.okoshki.space']);
/** 'stand', 'prod' or 'stand+prod' for the site URLs a test touched; '' when it touched none. */
export function envOf(urls: Iterable<string>): string {
  const envs = new Set<string>();
  for (const u of urls) {
    let url: URL;
    try { url = new URL(u, BASE_URL); } catch { continue; }
    if (!SITE_HOSTS.has(url.host)) continue;
    envs.add(url.pathname.startsWith('/test/') ? 'stand' : 'prod');
  }
  return ['stand', 'prod'].filter((e) => envs.has(e)).join('+');
}

/**
 * A known site bug (src/data/known-issues.ts → KNOWN_BUGS), checked at exactly one place (Dasha, 8 Dec 2026:
 * an expected failure must not hide another one). Everything else in the test is an ordinary check and fails the
 * test as usual. `check` holds only the assertion that shows the bug:
 *  - it fails  → the bug is still there: the test passes, with a `known-bug-present` note for the CI verdict
 *    (an unapproved bug keeps the verdict red);
 *  - it passes → the bug looks fixed: the test fails and says so, so the check is turned into a regular one.
 */
export async function expectKnownBug(id: KnownBugId, check: () => Promise<void> | void) {
  const bug: { title: string; approved?: string } = KNOWN_BUGS[id];
  const info = test.info();
  info.annotations.push({ type: 'known-bug', description: id });
  if (bug.approved) info.annotations.push({ type: 'known-bug-approved', description: `${id}: ${bug.approved}` });
  try {
    await check();
  } catch {
    info.annotations.push({ type: 'known-bug-present', description: id });
    return;
  }
  throw new Error(`${id} looks fixed: its check passed. Make it a regular check and remove ${id} from KNOWN_BUGS.`);
}

export const test = base.extend<Fixtures & Options>({
  allowConsoleErrors: [[], { option: true }],

  context: async ({ context }, use, testInfo) => {
    await blockVisitCounter(context);
    await use(context);
    if (testInfo.status === testInfo.expectedStatus) expect(visitsSent(context), 'visits reached the real visit counter').toEqual([]);
  },

  /**
   * On a failure Playwright attaches error-context.md with an ARIA snapshot of the whole page, so every text on it
   * (screenshots and traces aside). Suites whose pages hold real calendar content turn it off with
   * `test.use({ pageSnapshotOnFailure: false })` (part of SPOILER_SAFE in tests/itogi/helpers.ts). Playwright reads
   * PLAYWRIGHT_NO_COPY_PROMPT when the test ends, so it is set for each test, before it runs.
   */
  pageSnapshotOnFailure: [true, { option: true }],
  pageSnapshotGuard: [
    async ({ pageSnapshotOnFailure }, use) => {
      if (pageSnapshotOnFailure) delete process.env.PLAYWRIGHT_NO_COPY_PROMPT;
      else process.env.PLAYWRIGHT_NO_COPY_PROMPT = '1';
      await use();
    },
    { auto: true },
  ],

  env: [
    async ({}, use, testInfo) => {
      const seen = new Set<string>();
      await use(seen);
      const env = envOf(seen);
      if (env) testInfo.annotations.push({ type: 'env', description: env });
    },
    { auto: true },
  ],

  request: async ({ request, env }, use) => {
    const note = (u: unknown) => { if (typeof u === 'string') env.add(u); else if (u && typeof (u as { url?: () => string }).url === 'function') env.add((u as { url: () => string }).url()); };
    const wrapped = new Proxy(request, {
      get(target, prop, receiver) {
        const v = Reflect.get(target, prop, receiver);
        if (typeof v !== 'function') return v;
        if (['get', 'head', 'post', 'put', 'patch', 'delete', 'fetch'].includes(String(prop)))
          return (url: unknown, ...rest: unknown[]) => { note(url); return (v as (...a: unknown[]) => unknown).call(target, url, ...rest); };
        return v.bind(target);
      },
    }) as APIRequestContext;
    await use(wrapped);
  },

  consoleGuard: [
    async ({ page, allowConsoleErrors }, use, testInfo) => {
      const entries: ConsoleEntry[] = [];
      page.on('console', (m) => {
        if (m.type() === 'error') entries.push({ type: 'console', text: m.text(), url: m.location().url });
      });
      page.on('pageerror', (e) => entries.push({ type: 'pageerror', text: `${e.name}: ${e.message}`, url: page.url() }));
      await use(entries);
      if (testInfo.status !== testInfo.expectedStatus) return; // don't pile a second failure on top
      const allowed = (t: string) => allowConsoleErrors.some((a) => (typeof a === 'string' ? t.includes(a) : a.test(t)));
      // Third-party font hiccups and the declared Cloudflare visit counter failing (e.g. offline)
      // are outside the site's control and are not app errors.
      const relevant = entries.filter((e) => !allowed(e.text) && !/fonts\.(googleapis|gstatic)\.com/.test(e.text + e.url) && !isDeclaredAnalytics(e.url) && !isDeclaredAnalytics(e.text));
      expect(relevant, 'the page logged JavaScript errors').toEqual([]);
    },
    { auto: true },
  ],

  network: [
    async ({ page, env }, use) => {
      const log = new NetworkLog();
      page.on('request', (r) => {
        log.requests.push(r);
        if (r.isNavigationRequest()) env.add(r.url());
      });
      page.on('requestfailed', (r) => log.failures.push({ url: r.url(), error: r.failure()?.errorText ?? '' }));
      page.on('response', (r) => {
        if (r.status() >= 400) log.badStatus.push({ url: r.url(), status: r.status() });
      });
      await use(log);
    },
    { auto: true },
  ],

  clipboard: async ({ page }, use) => {
    await page.addInitScript(() => {
      const w = window as unknown as { __copied: string[] };
      w.__copied = [];
      const writeText = async (t: string) => {
        w.__copied.push(String(t));
      };
      try {
        Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText, readText: async () => w.__copied.at(-1) ?? '' } });
      } catch {
        /* ignore */
      }
      const exec = document.execCommand.bind(document);
      document.execCommand = (cmd: string, ...rest: unknown[]) => {
        if (cmd === 'copy') {
          const el = document.activeElement as HTMLTextAreaElement | null;
          if (el && 'value' in el) w.__copied.push(el.value);
          return true;
        }
        return exec(cmd, ...(rest as [boolean, string]));
      };
    });
    await use(new ClipboardSpy(page));
  },
});

export { expect };
