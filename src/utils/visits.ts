import type { BrowserContext, Response } from '@playwright/test';

/**
 * The site's visit counter (Cloudflare Web Analytics, «Automatic setup»): Cloudflare puts its script
 * static.cloudflareinsights.com/beacon.min.js into every page of okoshki.space, the stands included, and the script
 * sends each visit as a POST to okoshki.space/cdn-cgi/rum. Dasha, 12 Dec 2026, 00:07: the counter must show only real
 * people, and test runs had been almost all of it (1.85 of 1.86 million visits in a week). So every browser context of
 * the suite answers both itself, before any page loads: the script with an empty one, the visit with 204. Nothing on
 * the site depends on the counter. Fulfilled, not aborted: an aborted load would log a console error.
 *
 * Every answer carries MARK. A counter response without it reached the real server: `visitsSent()` lists those, and
 * the shared fixture fails the test on any.
 */
const MARK = 'x-okoshki-qa';
export const isVisitCounter = (url: string) => /^https:\/\/static\.cloudflareinsights\.com\//.test(url) || /\/cdn-cgi\/rum(?:[/?#]|$)/.test(url);

const sent = new WeakMap<BrowserContext, string[]>();

export async function blockVisitCounter(context: BrowserContext) {
  if (sent.has(context)) return;
  const leaked: string[] = [];
  sent.set(context, leaked);
  await context.route('https://static.cloudflareinsights.com/**', (r) => r.fulfill({ status: 200, contentType: 'text/javascript', headers: { [MARK]: 'visit counter' }, body: '' }));
  await context.route((u) => /\/cdn-cgi\/rum(?:[/?#]|$)/.test(u.pathname + u.search), (r) => r.fulfill({ status: 204, headers: { [MARK]: 'visit counter' }, body: '' }));
  context.on('response', (res: Response) => {
    if (isVisitCounter(res.url()) && !res.headers()[MARK]) leaked.push(`${res.request().method()} ${res.url()} → ${res.status()}`);
  });
}

/** Counter requests of `context` that were answered by the real server (none, while blockVisitCounter holds). */
export const visitsSent = (context: BrowserContext): string[] => [...(sent.get(context) ?? [])];
