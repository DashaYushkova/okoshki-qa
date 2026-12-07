import { test as base, expect, type Page, type Request } from '@playwright/test';
import { isDeclaredAnalytics } from '../data/known-issues';
import { GOOGLE_FONTS } from '../data/routes';

/**
 * Project-wide test fixtures.
 *
 * - consoleGuard (automatic): fails a test that passed its own assertions but made the page log
 *   a JS error or an uncaught exception. Opt out per test with `test.use({ allowConsoleErrors: [...] })`.
 * - network (automatic): records every request, so privacy tests can assert who the page talks to.
 * - clipboard: records what the page copies, in every browser (WebKit has no clipboard read API).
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

type Options = { allowConsoleErrors: (string | RegExp)[] };
type Fixtures = { consoleGuard: ConsoleEntry[]; network: NetworkLog; clipboard: ClipboardSpy };

export const test = base.extend<Fixtures & Options>({
  allowConsoleErrors: [[], { option: true }],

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
    async ({ page }, use) => {
      const log = new NetworkLog();
      page.on('request', (r) => log.requests.push(r));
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
