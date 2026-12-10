import ICAL from 'ical.js';

/**
 * A reminder file (.ics) read the way a calendar app reads it (Dasha, 10 Dec 2026: do the reminders really get into
 * the phone's calendar?). Browser tests cannot open the Calendar app, so the file itself is held to the standard
 * (RFC 5545) with the parser Thunderbird uses, ical.js, and its next occurrences are worked out from it.
 */
export type IcsFacts = {
  version: string | null;
  prodid: string | null;
  events: number;
  uid: string | null;
  dtstampUtc: boolean;
  floating: boolean;
  summary: string | null;
  url: string | null;
  next: string[];
  alarm: { action: string | null; trigger: string | null; description: string | null } | null;
};

/** Parse with ical.js; throws if a calendar app could not read the file. */
export function readIcs(text: string, occurrences = 3): IcsFacts {
  const cal = new ICAL.Component(ICAL.parse(text));
  const evs = cal.getAllSubcomponents('vevent');
  const ev = evs[0];
  const e = new ICAL.Event(ev);
  const it = e.iterator();
  const next: string[] = [];
  for (let i = 0; i < occurrences; i++) {
    const t = it.next();
    if (!t) break;
    next.push(t.toString());
  }
  const al = ev.getFirstSubcomponent('valarm');
  const str = (v: unknown) => (v === null || v === undefined ? null : String(v));
  const stamp = ev.getFirstPropertyValue('dtstamp') as ICAL.Time | null;
  const start = ev.getFirstPropertyValue('dtstart') as ICAL.Time;
  return {
    version: str(cal.getFirstPropertyValue('version')),
    prodid: str(cal.getFirstPropertyValue('prodid')),
    events: evs.length,
    uid: str(ev.getFirstPropertyValue('uid')),
    dtstampUtc: !!stamp && stamp.zone?.tzid === 'UTC',
    floating: start.zone?.tzid === 'floating',
    summary: str(ev.getFirstPropertyValue('summary')),
    url: str(ev.getFirstPropertyValue('url')),
    next,
    alarm: al ? { action: str(al.getFirstPropertyValue('action')), trigger: str(al.getFirstPropertyValue('trigger')), description: str(al.getFirstPropertyValue('description')) } : null,
  };
}

/**
 * The line rules of RFC 5545 §3.1 that strict readers care about: every line ends with CRLF (the last one too), no
 * bare LF, no line longer than 75 octets unless folded. Returns what breaks them, by property name only.
 */
export function icsLineProblems(text: string): string[] {
  const out: string[] = [];
  if (!text.endsWith('\r\n')) out.push('the last line does not end with CRLF');
  if (/(^|[^\r])\n/.test(text)) out.push('a line ends with a bare LF');
  for (const l of text.split('\r\n')) {
    const n = Buffer.byteLength(l, 'utf8');
    if (n > 75) out.push(`${l.split(/[:;]/)[0]} is ${n} octets on one line (fold at 75)`);
  }
  return out;
}

/** Lines folded at 75 octets (RFC 5545 §3.1: CRLF + one space or tab) joined back, the way a calendar app reads them. */
export const unfold = (text: string) => text.replace(/\r\n[ \t]/g, '');

