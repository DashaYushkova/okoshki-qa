import type { Locator, Page } from '@playwright/test';

/**
 * Things wider than the viewport (a horizontal scrollbar or clipped text on phones). Returns short
 * descriptions. `ignore` takes selectors of known, documented overflows (see known-issues.ts).
 */
export async function horizontalOverflow(page: Page, ignore: string[] = []): Promise<string[]> {
  return page.evaluate((ign) => {
    const ignored = (el: Element) => ign.some((s) => el.closest(s));
    const vw = document.documentElement.clientWidth;
    const out: string[] = [];
    const docOverflow = document.documentElement.scrollWidth > vw + 1;
    for (const el of Array.from(document.body.querySelectorAll<HTMLElement>('*'))) {
      const cs = getComputedStyle(el);
      if (cs.position === 'fixed' || cs.display === 'none' || cs.visibility === 'hidden') continue;
      if (el.closest('svg') || el.closest('[aria-hidden="true"]') || ignored(el)) continue;
      const r = el.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) continue;
      // Ignore things inside a clipping ancestor (overflow hidden/clip/auto).
      let clipped = false;
      for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) {
        const o = getComputedStyle(p);
        if (/(hidden|clip|auto|scroll)/.test(o.overflowX + o.overflow)) { clipped = true; break; }
      }
      if (clipped) continue;
      const name = `${el.tagName.toLowerCase()}${el.id ? '#' + el.id : ''}${el.classList.length ? '.' + [...el.classList].join('.') : ''}`;
      if (r.right > vw + 1 || r.left < -1) out.push(`${name} [${Math.round(r.left)}..${Math.round(r.right)}] vw=${vw}`);
      // Text that spills out of its own box (e.g. an unbreakable heading on a 320 px phone).
      else if (cs.overflowX === 'visible' && el.scrollWidth > el.clientWidth + 1 && el.clientWidth > 0 && r.left + el.scrollWidth > vw + 1 && !el.children.length)
        out.push(`${name} text ${el.scrollWidth}px in a ${el.clientWidth}px box`);
    }
    if (docOverflow && (out.length || !ign.length)) out.unshift(`document scrollWidth ${document.documentElement.scrollWidth} > ${vw}`);
    return out.slice(0, 10);
  }, ignore);
}

/**
 * Touch targets that fail WCAG 2.5.8 (Target Size, Minimum): smaller than 24×24 CSS px AND without
 * the spacing exception (a 24 px circle centred on the target must not touch any other target).
 * Inline text links are exempt, as the criterion allows.
 */
export async function smallTapTargets(page: Page, root = 'body', min = 24): Promise<string[]> {
  return page.evaluate(
    ([sel, m]) => {
      const size = m as number;
      const all = Array.from(document.querySelectorAll<HTMLElement>(`${sel} a[href], ${sel} button, ${sel} input:not([type=hidden]), ${sel} select, ${sel} textarea, ${sel} [role=button], ${sel} [role=tab]`)).filter((el) => {
        const cs = getComputedStyle(el);
        if (cs.display === 'none' || cs.visibility === 'hidden' || el.closest('[hidden]') || el.closest('[aria-hidden="true"]')) return false;
        if (el.matches('input') && el.closest('label')) return false; // the label is the target
        const r = el.getBoundingClientRect();
        return r.width > 0 && r.height > 0;
      });
      const rects = all.map((el) => el.getBoundingClientRect());
      const out: string[] = [];
      all.forEach((el, i) => {
        const r = rects[i];
        if (r.width >= size && r.height >= size) return;
        if (el.tagName === 'A' && getComputedStyle(el).display === 'inline') return;
        const cx = r.x + r.width / 2, cy = r.y + r.height / 2, rad = size / 2;
        const clash = rects.some((o, j) => {
          if (j === i || all[j].contains(el) || el.contains(all[j])) return false;
          const dx = Math.max(o.x - cx, 0, cx - (o.x + o.width)), dy = Math.max(o.y - cy, 0, cy - (o.y + o.height));
          return Math.hypot(dx, dy) < rad;
        });
        if (clash) out.push(`${el.tagName.toLowerCase()} "${(el.getAttribute('aria-label') || el.textContent || '').trim().slice(0, 30)}" ${Math.round(r.width)}×${Math.round(r.height)}`);
      });
      return out;
    },
    [root, min] as const,
  );
}

/** Wait for web fonts and two animation frames. Page objects use it after every load; it does not look at which font is drawn. */
export async function fontsAndFrames(page: Page) {
  await page.evaluate(async () => {
    await (document as Document & { fonts?: FontFaceSet }).fonts?.ready;
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
  });
}

/**
 * Call before a screenshot or a measurement: waits for web fonts and two animation frames, and in Chrome refuses to go
 * on while the page draws a fallback font instead of its own (see `fontsNotApplied`); the retry loads the page again.
 * Safari projects are not held to it yet: the check has only been tried in Chrome (12 Dec 2026).
 */
export async function settle(page: Page) {
  await fontsAndFrames(page);
  if (page.context().browser()?.browserType().name() !== 'chromium') return;
  const missing = await fontsNotApplied(page);
  if (missing.length) throw new Error(`The page draws a fallback font instead of: ${missing.join(', ')} (a slow font load; with font-display: fallback a late font is never swapped in). A screenshot or a measurement now would be of the wrong font.`);
}

/**
 * Web fonts the page asks for but does not draw with. The calendars declare `font-display: fallback`: a font that
 * takes longer than about three seconds is not swapped in for the rest of that page view, although it still loads and
 * `document.fonts.ready` resolves. Found 12 Dec 2026: one production baseline had been shot that way and kept the
 * production verdict red. For every family + weight + style of visible text that has an @font-face covering its
 * letters, a hidden probe with the same letters is measured with and without the family: equal widths mean the
 * fallback is what gets drawn. Returns names like "Oswald 600"; reads letters only to measure them, returns none.
 */
export function fontsNotApplied(page: Page): Promise<string[]> {
  return page.evaluate(async () => {
    const fonts = (document as Document & { fonts?: FontFaceSet }).fonts;
    if (!fonts || !document.body) return [];
    const clean = (s: string) => s.trim().replace(/^["']|["']$/g, '');
    const ranges = (r: string) => r.split(',').map((p) => {
      const [a, b] = p.trim().replace(/^U\+/i, '').split('-');
      return [parseInt(a.replace(/\?/g, '0'), 16), parseInt((b ?? a).replace(/\?/g, 'F'), 16)] as const;
    }).filter(([a, b]) => !Number.isNaN(a) && !Number.isNaN(b));
    const declared = new Map<string, (readonly [number, number])[]>();
    for (const f of fonts) declared.set(clean(f.family), [...(declared.get(clean(f.family)) ?? []), ...ranges(f.unicodeRange || 'U+0-10FFFF')]);
    if (!declared.size) return [];
    // one sample per family + weight + style: the letters and digits of visible text that the family has glyph ranges for
    const samples = new Map<string, { family: string; weight: string; style: string; text: string }>();
    for (const el of document.body.querySelectorAll<HTMLElement>('*')) {
      const own = [...el.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent ?? '').join('');
      if (!/[\p{L}\p{N}]/u.test(own) || !el.getClientRects().length) continue;
      const cs = getComputedStyle(el), family = clean(cs.fontFamily.split(',')[0]), covered = declared.get(family);
      if (!covered) continue;
      const key = `${family}|${cs.fontWeight}|${cs.fontStyle}`, had = samples.get(key)?.text ?? '';
      if (had.length >= 16) continue;
      const add = [...new Set(own)].filter((ch) => /[\p{L}\p{N}]/u.test(ch) && !had.includes(ch) && covered.some(([a, b]) => ch.codePointAt(0)! >= a && ch.codePointAt(0)! <= b));
      if (had || add.length) samples.set(key, { family, weight: cs.fontWeight, style: cs.fontStyle, text: (had + add.join('')).slice(0, 16) });
    }
    const probe = document.createElement('span');
    probe.setAttribute('aria-hidden', 'true');
    probe.style.cssText = 'position:absolute;left:-9999px;top:0;visibility:hidden;white-space:nowrap;font-size:72px;letter-spacing:0;text-transform:none;font-variant:normal';
    document.body.appendChild(probe);
    const width = (family: string) => { probe.style.fontFamily = family; return probe.getBoundingClientRect().width; };
    const measure = () => {
      const out: string[] = [];
      for (const s of samples.values()) {
        if (!s.text) continue;
        probe.style.fontWeight = s.weight;
        probe.style.fontStyle = s.style;
        probe.textContent = s.text;
        if (width(`"${s.family}", monospace`) === width('monospace') && width(`"${s.family}", serif`) === width('serif')) out.push(`${s.family} ${s.weight}${s.style === 'normal' ? '' : ` ${s.style}`}`);
      }
      return out;
    };
    let out = measure();
    // if the probe itself made a font start loading (text that was laid out but never drawn), wait for it and look again
    if (out.length && fonts.status === 'loading') { await fonts.ready; out = measure(); }
    probe.remove();
    return out;
  });
}

/**
 * Words left hanging at the end of a line, the way a typesetter would flag them: a short word (one or two
 * letters: «с», «в», «из», «и», "of", "a") whose next word went to the next line, or a number cut off from
 * the word after it («7 / окон»). Each finding is "word ⏎ next". Text the tests wrote themselves only.
 * Also a dash that starts a line («А февраль ⏎ — переходный»; Dasha, 12 Dec 2026, 22:59, of the Saturdays hint:
 * «переносится на вторую строку с тире в начале»): it belongs at the end of the line before, so findings
 * "word ⏎ —" are reported in both languages (Б-58).
 */
export function hangingWords(target: Locator, o: { shortWords?: boolean } = {}): Promise<string[]> {
  return target.evaluate((root, shortWords) => {
    // Words are compared only inside one block of text and between two <br>s: a line that ends by design is not a wrap.
    const isBlock = (el: Element) => !['inline', 'inline-block', 'contents'].includes(getComputedStyle(el).display);
    const blockOf = (n: Node) => { let e = n.parentElement; while (e && e !== root && !isBlock(e)) e = e.parentElement; return e; };
    const words: { w: string; line: number; block: Element | null; seg: number }[] = [];
    let seg = 0;
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      if (n.nodeType === Node.ELEMENT_NODE) { if ((n as Element).tagName === 'BR') seg++; continue; }
      const text = n.textContent ?? '';
      const block = blockOf(n);
      const re = /[^ \n\t]+/g; // a no-break space (U+00A0) keeps two words together, so it is not a separator here
      for (let m = re.exec(text); m; m = re.exec(text)) {
        const r = document.createRange();
        r.setStart(n, m.index);
        r.setEnd(n, m.index + m[0].length);
        const rects = [...r.getClientRects()].filter((x) => x.width > 0);
        if (!rects.length) continue;
        words.push({ w: m[0], line: Math.round(rects[0].top), block, seg });
      }
    }
    const out: string[] = [];
    for (let i = 0; i + 1 < words.length; i++) {
      const a = words[i], b = words[i + 1];
      if (a.line === b.line || a.block !== b.block || a.seg !== b.seg) continue;
      const ends = /[.,:;!?…)»"”]$/.test(a.w); // a word that closes a clause may end a line
      const bare = a.w.replace(/[.,:;!?»«"“”()—–-]/g, '');
      const shortWord = shortWords && !ends && /^\p{L}{1,2}$/u.test(bare); // Russian typesetting; English lets "a" or "of" end a line
      const numberBeforeWord = !ends && /^\d+$/.test(bare) && /^\p{L}/u.test(b.w);
      const dashStartsLine = /^[—–]$/.test(b.w);
      if (shortWord || numberBeforeWord || dashStartsLine) out.push(`${a.w} ⏎ ${b.w}`);
    }
    return out;
  }, o.shortWords ?? true);
}

/**
 * Spaced dashes (« — », « – ») that can still go to the start of a line: the space before the dash is a regular
 * one, not U+00A0 (Б-58). Visible text only, counted inside each block; returns a number, so no text is reported.
 */
export function unGluedDashes(target: Locator): Promise<number> {
  return target.evaluate((root) => {
    const isBlock = (el: Element) => !['inline', 'inline-block', 'contents'].includes(getComputedStyle(el).display);
    const blockOf = (n: Node) => { let e = n.parentElement; while (e && e !== root && !isBlock(e)) e = e.parentElement; return e; };
    let n = 0, prevText = '', prevBlock: Element | null = null;
    const tw = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    for (let t = tw.nextNode(); t; t = tw.nextNode()) {
      const el = t.parentElement;
      if (!el || el.closest('script,style,template,noscript') || !el.checkVisibility()) continue;
      const text = t.textContent ?? '', block = blockOf(t);
      n += (text.match(/[ \t\r\n][—–](?=[ \u00a0\t\r\n]|$)/g) ?? []).length;
      if (/^[—–](?=[ \u00a0\t\r\n]|$)/.test(text) && block === prevBlock && /[ \t\r\n]$/.test(prevText)) n++;
      if (text.trim() || block !== prevBlock) { prevText = text; prevBlock = block; }
    }
    return n;
  });
}

/** Run hangingWords() on `root` at each width; findings are prefixed with the width. */
export async function hangingAtWidths(page: Page, root: string, widths: number[], o: { shortWords?: boolean } = {}): Promise<string[]> {
  const found: string[] = [];
  const h = page.viewportSize()?.height ?? 900;
  for (const w of widths) {
    await page.setViewportSize({ width: w, height: h });
    await page.waitForTimeout(150);
    for (const x of await hangingWords(page.locator(root).first(), o)) found.push(`${w}px: ${x}`);
  }
  return found;
}
export const TYPO_WIDTHS = [320, 375, 390, 430, 768, 1280, 1440, 1920];
