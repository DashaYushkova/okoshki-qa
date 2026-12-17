import type { Locator } from '@playwright/test';

/**
 * A time field since 825cb89 (stand, 17 Dec 2026): the browser's <input type=time> lies invisible (opacity 0, absolute,
 * inset) over span.ttv, which shows the time in the device's format; both sit in span.tt. Tests still fill the input.
 * Measured from the input's own locator.
 */
export type TimeBox = {
  wrapped: boolean;
  shown: string;
  shownHidden: string | null;
  /** covers: the invisible field lies over the whole box (it may reach a little past it, for a bigger tap target) */
  input: { opacity: string; position: string; covers: boolean };
  box: { width: number; height: number; borderTop: string; borderBottom: string; paddingLeft: number; paddingRight: number };
  text: { width: number; left: number; right: number; top: number; bottom: number };
};

export function timeBox(input: Locator): Promise<TimeBox> {
  return input.evaluate((el) => {
    const tt = el.closest('.tt') as HTMLElement | null;
    const v = tt?.querySelector('.ttv') as HTMLElement | null;
    const ci = getComputedStyle(el), r = el.getBoundingClientRect();
    const b = (tt ?? el).getBoundingClientRect(), cb = getComputedStyle(tt ?? el);
    const range = document.createRange();
    if (v) range.selectNodeContents(v);
    const t = v ? range.getBoundingClientRect() : r;
    return {
      wrapped: !!tt && !!v,
      shown: (v?.textContent ?? '').replace(/\s+/g, ' ').trim(),
      shownHidden: v?.getAttribute('aria-hidden') ?? null,
      input: { opacity: ci.opacity, position: ci.position, covers: r.left <= b.left + 1.5 && r.right >= b.right - 1.5 && r.top <= b.top + 1.5 && r.bottom >= b.bottom - 1.5 },
      box: { width: b.width, height: b.height, borderTop: cb.borderTopStyle, borderBottom: cb.borderBottomStyle, paddingLeft: parseFloat(cb.paddingLeft), paddingRight: parseFloat(cb.paddingRight) },
      text: { width: t.width, left: t.left - b.left, right: b.right - t.right, top: t.top - b.top, bottom: b.bottom - t.bottom },
    };
  });
}
