import type { Page } from '@playwright/test';

/** Elements wider than the viewport (a horizontal scrollbar on phones). Returns short descriptions. */
export async function horizontalOverflow(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const vw = document.documentElement.clientWidth;
    const out: string[] = [];
    if (document.documentElement.scrollWidth > vw + 1) out.push(`document scrollWidth ${document.documentElement.scrollWidth} > ${vw}`);
    for (const el of Array.from(document.body.querySelectorAll<HTMLElement>('*'))) {
      const cs = getComputedStyle(el);
      if (cs.position === 'fixed' || cs.display === 'none' || cs.visibility === 'hidden') continue;
      if (el.closest('svg') || el.closest('[aria-hidden="true"]')) continue;
      const r = el.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) continue;
      // Ignore things inside a clipping ancestor (overflow hidden/clip/auto).
      let clipped = false;
      for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) {
        const o = getComputedStyle(p);
        if (/(hidden|clip|auto|scroll)/.test(o.overflowX + o.overflow)) { clipped = true; break; }
      }
      if (clipped) continue;
      if (r.right > vw + 1 || r.left < -1) out.push(`${el.tagName.toLowerCase()}${el.id ? '#' + el.id : ''}.${[...el.classList].join('.')} [${Math.round(r.left)}..${Math.round(r.right)}] vw=${vw}`);
    }
    return out.slice(0, 10);
  });
}

/** Interactive elements smaller than the minimum touch target (WCAG 2.5.8 says 24×24 CSS px). */
export async function smallTapTargets(page: Page, root = 'body', min = 24): Promise<string[]> {
  return page.evaluate(
    ([sel, m]) => {
      const out: string[] = [];
      for (const el of Array.from(document.querySelectorAll<HTMLElement>(`${sel} a[href], ${sel} button, ${sel} input:not([type=hidden]), ${sel} select, ${sel} textarea, ${sel} [role=button], ${sel} [role=tab]`))) {
        const cs = getComputedStyle(el);
        if (cs.display === 'none' || cs.visibility === 'hidden' || el.closest('[hidden]') || el.closest('[aria-hidden="true"]')) continue;
        const r = el.getBoundingClientRect();
        if (r.width === 0 && r.height === 0) continue;
        // Visually hidden inputs wrapped in a <label> use the label as their target.
        if (el.matches('input') && el.closest('label')) continue;
        if (r.width < (m as number) || r.height < (m as number)) {
          // Inline text links are exempt (WCAG 2.5.8 "inline" exception).
          if (el.tagName === 'A' && cs.display === 'inline') continue;
          out.push(`${el.tagName.toLowerCase()} "${(el.getAttribute('aria-label') || el.textContent || '').trim().slice(0, 30)}" ${Math.round(r.width)}×${Math.round(r.height)}`);
        }
      }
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
