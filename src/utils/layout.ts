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

/** Wait for web fonts and two animation frames, so screenshots and measurements are stable. */
export async function settle(page: Page) {
  await page.evaluate(async () => {
    await (document as Document & { fonts?: FontFaceSet }).fonts?.ready;
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
  });
}

/**
 * Words left hanging at the end of a line, the way a typesetter would flag them: a short word (one or two
 * letters: «с», «в», «из», «и», "of", "a") whose next word went to the next line, or a number cut off from
 * the word after it («7 / окон»). Each finding is "word ⏎ next". Text the tests wrote themselves only.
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
      if (shortWord || numberBeforeWord) out.push(`${a.w} ⏎ ${b.w}`);
    }
    return out;
  }, o.shortWords ?? true);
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
