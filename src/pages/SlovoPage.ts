import { expect, test, type Locator, type Page } from '@playwright/test';
import { KNOWN_LAYOUT } from '../data/known-issues';
import { BasePage, type Lang } from './BasePage';

export type SlovoTheme = 'paper' | 'neon' | 'glass';

/** «Слово дня» — a tear-off calendar for 2027. Works for the real calendar and its stand. */
export class SlovoPage extends BasePage {
  constructor(page: Page, readonly path: string) { super(page); }

  readonly cal = this.page.locator('#cal');
  /** The sheet currently on top of the pad (not one that is flying away). */
  readonly top = this.page.locator('#stack .page:not(.fly)');
  readonly cover = this.page.locator('#stack .page.cover:not(.fly)');
  readonly fav = this.page.locator('#stack .page:not(.fly) button.fav');
  readonly date = this.page.locator('#stack .page:not(.fly) .date');
  readonly done = this.page.locator('#done');
  readonly hint = this.page.locator('#hint');
  readonly catchUp = this.page.locator('#catch');
  readonly stubs = this.page.locator('#stubs .stub');

  readonly back = this.page.locator('#back');
  readonly favs = this.page.locator('#favs');
  readonly favCount = this.page.locator('#favn');
  readonly sound = this.page.locator('#snd');
  readonly style = this.page.locator('#thm');
  readonly home = this.page.locator('#home');
  langButton(l: Lang) { return this.page.locator(`#lang button[data-l="${l}"]`); }

  readonly favSheet = this.page.locator('#sheet');
  readonly favGrid = this.page.locator('#grid');
  readonly favMinis = this.page.locator('#grid .mini');
  readonly favEmpty = this.page.locator('#grid .empty');
  readonly favClose = this.page.locator('#sheet button.close');
  readonly view = this.page.locator('#view');
  readonly viewPage = this.page.locator('#vpage .page');
  readonly unfav = this.page.locator('#unfav');
  readonly viewBack = this.page.locator('#view .row button[data-vclose]');

  readonly styleSheet = this.page.locator('#tsheet');
  themeOption(t: SlovoTheme) { return this.page.locator(`#tsheet .topt[data-th="${t}"]`); }
  readonly styleClose = this.page.locator('#tsheet button.close');

  /**
   * Press a button, working around two test-tool limits (not calendar defects):
   *  - where the page is zoomed out by its known overflow (KNOWN_LAYOUT.slovoZoomedOut), Chrome's emulated
   *    taps miss, so the click is dispatched on the element itself;
   *  - in WebKit on CI the frosted (backdrop-filter) sheets on big high-DPR screens render too slowly for
   *    Playwright's "element is stable" check, so finite animations are awaited and the click is forced.
   * Either way the element must be visible and enabled first.
   */
  async press(l: Locator, o: { position?: { x: number; y: number } } = {}) {
    if (KNOWN_LAYOUT.slovoZoomedOut.projects.includes(test.info().project.name)) {
      await expect(l).toBeVisible();
      await l.dispatchEvent('click');
    } else if (this.page.context().browser()?.browserType().name() === 'webkit') {
      await expect(l).toBeVisible();
      await expect(l).toBeEnabled();
      await this.animationsDone();
      await l.click({ ...o, force: true });
    } else {
      await l.click(o);
    }
  }

  /** Wait until every finite CSS animation/transition on the page has finished. */
  async animationsDone() {
    await this.page.evaluate(() =>
      Promise.all(document.getAnimations().filter((a) => a.effect?.getTiming().iterations !== Infinity).map((a) => a.finished.catch(() => undefined))),
    );
  }

  async ready() {
    await this.page.waitForFunction(() => (window as unknown as { READY?: number }).READY === 1);
  }

  /** Tear the top sheet with the keyboard (→ or Space). */
  async tearByKey(key: 'ArrowRight' | 'Space' = 'ArrowRight') {
    await this.page.keyboard.press(key === 'Space' ? ' ' : key);
  }

  /** Tear the top sheet with a real pointer drag: press, pull down, release. */
  async tearByDrag(distance = 160) {
    const box = await this.top.boundingBox();
    if (!box) throw new Error('no sheet on the pad');
    const x = box.x + box.width / 2, y = box.y + box.height * 0.45;
    await this.page.mouse.move(x, y);
    await this.page.mouse.down();
    for (let i = 1; i <= 8; i++) await this.page.mouse.move(x, y + (distance * i) / 8);
    await this.page.mouse.up();
  }

  async chooseTheme(t: SlovoTheme) {
    await this.press(this.style);
    await this.page.locator('#tsheet.on').waitFor();
    await this.press(this.themeOption(t));
  }

  /** Index of the sheet on top, as stored by the app (-1 = cover). */
  topIndex() {
    return this.page.evaluate(() => {
      const ls = localStorage as unknown as Record<string, string>;
      const k = Object.keys(ls).find((x) => /slovo-2027-idx$/.test(x));
      return k ? JSON.parse(ls[k]) : null;
    });
  }
}
