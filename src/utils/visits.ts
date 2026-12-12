import type { BrowserContext, Request } from '@playwright/test';

/**
 * The site's visit counter (Cloudflare Web Analytics, «Automatic setup»): Cloudflare puts its script
 * static.cloudflareinsights.com/beacon.min.js into every page of okoshki.space, the stands included, and the script
 * sends each visit as a POST to okoshki.space/cdn-cgi/rum. Dasha, 12 Dec 2026, 00:07: the counter must show only real
 * people, and test runs had been almost all of it (1.85 of 1.86 million visits in a week).
 *
 * Every browser context of the suite stops the visit inside the page: an init script answers sendBeacon, fetch and
 * XMLHttpRequest calls to /cdn-cgi/rum itself, so the visit never leaves the browser. Loading the script itself counts
 * nothing. No request routing on purpose: in Playwright any route turns the HTTP cache off and pauses every request
 * on its way, and that made the Safari projects run past their time limit (12 Dec 2026, run 48943684447).
 *
 * A counter POST that still reaches the network is recorded: `visitsSent()` lists those, and the shared fixture fails
 * the test on any.
 */
export const isVisitCounter = (url: string) => /^https:\/\/static\.cloudflareinsights\.com\//.test(url) || /\/cdn-cgi\/rum(?:[/?#]|$)/.test(url);
const isVisit = (r: Request) => r.method() !== 'GET' && /\/cdn-cgi\/rum(?:[/?#]|$)/.test(r.url());

const sent = new WeakMap<BrowserContext, string[]>();

export async function blockVisitCounter(context: BrowserContext) {
  if (sent.has(context)) return;
  const leaked: string[] = [];
  sent.set(context, leaked);
  await context.addInitScript(() => {
    const visit = (u: unknown) => { try { return /\/cdn-cgi\/rum(?:[/?#]|$)/.test(new URL(String(u instanceof Request ? u.url : u), location.href).pathname); } catch { return false; } };
    const w = window as unknown as { __okoshkiVisitsStopped?: number };
    w.__okoshkiVisitsStopped = 0;
    if (navigator.sendBeacon) {
      const beacon = navigator.sendBeacon.bind(navigator);
      navigator.sendBeacon = (url: string | URL, data?: BodyInit | null) => (visit(url) ? (w.__okoshkiVisitsStopped!++, true) : beacon(url, data));
    }
    const fetch0 = window.fetch.bind(window);
    window.fetch = (input: RequestInfo | URL, init?: RequestInit) => (visit(input) ? (w.__okoshkiVisitsStopped!++, Promise.resolve(new Response(null, { status: 204 }))) : fetch0(input, init));
    const open0 = XMLHttpRequest.prototype.open, send0 = XMLHttpRequest.prototype.send;
    XMLHttpRequest.prototype.open = function (this: XMLHttpRequest & { __visit?: boolean }, ...a: unknown[]) {
      this.__visit = visit(a[1]);
      return (open0 as (...x: unknown[]) => void).apply(this, a);
    };
    XMLHttpRequest.prototype.send = function (this: XMLHttpRequest & { __visit?: boolean }, body?: Document | XMLHttpRequestBodyInit | null) {
      if (this.__visit) { w.__okoshkiVisitsStopped!++; return; }
      return send0.call(this, body);
    };
  });
  context.on('request', (r) => { if (isVisit(r)) leaked.push(`${r.method()} ${r.url()}`); });
}

/** Visits of `context` that left the browser for the counter (none, while blockVisitCounter holds). */
export const visitsSent = (context: BrowserContext): string[] => [...(sent.get(context) ?? [])];
