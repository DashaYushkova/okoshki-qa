import type { Page } from '@playwright/test';
import { BasePage, type Lang } from './BasePage';

/** okoshki.space — the hub with every calendar. */
export class HubPage extends BasePage {
  /** `path` is '/' for the site, '/test/' for the stands' hub (site 38ce5eb). */
  constructor(page: Page, readonly path: string = '/') { super(page); }

  readonly h1 = this.page.locator('h1');
  readonly lead = this.page.locator('.lead');
  readonly langGroup = this.page.locator('#lang');
  langButton(l: Lang) { return this.page.locator(`#lang button[data-l="${l}"]`); }

  /** The real hub has one `section.live`; the stands' hub since 929c585 (god/hub-next) a row of the month and a row of
   * the year, each with its own `.live` grid, and hides the cards that are out of season. */
  readonly calendars = this.page.locator('.live');
  readonly cards = this.page.locator('.live a.cal:not([hidden])');
  readonly itogi = this.page.locator('#cItogi');
  readonly god = this.page.locator('#aGod');
  readonly slovo = this.page.locator('#aSlovo');
  readonly chipItogi = this.page.locator('#sItogi');
  readonly chipGod = this.page.locator('#sGod');
  readonly chipSlovo = this.page.locator('#sSlovo');
  readonly mineItogi = this.page.locator('#mItogi');
  readonly mineGod = this.page.locator('#mGod');
  readonly mineSlovo = this.page.locator('#mSlovo');
  readonly picItogi = this.page.locator('#pItogi');
  readonly picGod = this.page.locator('#pGod');
  readonly picSlovo = this.page.locator('.pic.slovo');

  readonly soon = this.page.locator('section.soon');
  readonly soonCards = this.page.locator('section.soon .idea:not([hidden])');

  /**
   * The window counts of the «Coming soon» cards («52 окна», «25 windows»), one entry each: whether the number
   * stays with its word, through a no-break space or a no-wrap style (Б-22). Shown cards only: the next main page
   * (god/hub-next) keeps the whole plan in «Скоро» and hides all but the next four.
   */
  async soonCountsKeepTogether(): Promise<boolean[]> {
    return this.page.$$eval('section.soon .idea .n span', (els) =>
      els
        .filter((e) => (e as HTMLElement).offsetParent !== null && /^\s*\d/.test(e.textContent ?? ''))
        .map((e) => /^\s*\d+ \S/.test(e.textContent ?? '') || /^(nowrap|pre)$/.test(getComputedStyle(e).whiteSpace)));
  }

  readonly footer = this.page.locator('footer');
  readonly about = this.page.locator('section.about');
  readonly avatar = this.page.locator('section.about img.ava');
  readonly contacts = this.page.locator('section.contacts');
  readonly mail = this.page.locator('#ctMail');
  readonly copyButtons = this.page.locator('button.cp');
  readonly payBlocks = this.page.locator('.pay');
  readonly copyright = this.page.locator('footer .copy');

  async switchTo(l: Lang) {
    await this.langButton(l).click();
  }
}
