import type { Page } from '@playwright/test';
import { ITOGI_URL } from '../config/env';
import { BasePage } from './BasePage';

/**
 * «Итоги года» — read-only checks. The questions are a surprise for the author too,
 * so tests only use locators and never read window text.
 */
export class ItogiPage extends BasePage {
  /** `path` is the real calendar, or '/test/itogi/' for its stand (site 38ce5eb): the same real questions. */
  constructor(page: Page, readonly path: string = ITOGI_URL) { super(page); }

  readonly h1 = this.page.locator('#h1, h1').first();
  readonly doors = this.page.locator('#grid .door');
  door(d: number) { return this.page.locator(`#grid .door[data-d="${d}"]`); }
  readonly ticks = this.page.locator('#ticks span');
  readonly opened = this.page.locator('#cOpen');
  readonly answered = this.page.locator('#cDone');
  readonly toast = this.page.locator('#toast');
  gender(g: 'f' | 'm') { return this.page.locator(`.seg button[data-g="${g}"]`); }
  readonly who = this.page.locator('#who');
  readonly langSwitch = this.page.locator('#lang');
  langButton(l: 'ru' | 'en') { return this.page.locator(`#lang button[data-l="${l}"]`); }
  readonly home = this.page.locator('a.home');

  readonly veil = this.page.locator('#veil');
  readonly sheetFields = this.page.locator('#sheet [data-i]');
  readonly saveState = this.page.locator('#ss');
  readonly bookOpen = this.page.locator('#bOpen');
  readonly bookVeil = this.page.locator('#bveil');
  readonly bookClose = this.page.locator('#bClose');
  readonly backup = this.page.locator('#bBak');
  readonly importInput = this.page.locator('#fImp');
  readonly backupMsg = this.page.locator('#kMsg');
  readonly downloadMd = this.page.locator('#bDl');
  readonly letterBox = this.page.locator('#lBox');

  async openDoor(d: number) {
    await this.door(d).click();
    await this.page.locator('#veil.on').waitFor();
  }
}
