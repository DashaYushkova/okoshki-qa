import type { Locator, Page } from '@playwright/test';
import { BasePage, type Lang } from './BasePage';

/** «Год с собой» — 365 windows, one a day through 2027. Works for the real calendar and its stand. */
export class GodPage extends BasePage {
  constructor(page: Page, readonly path: string) { super(page); }

  readonly h1 = this.page.locator('h1');
  readonly home = this.page.locator('a.home');
  langButton(l: Lang) { return this.page.locator(`#lang button[data-l="${l}"]`); }
  readonly whoRow = this.page.locator('#whoRow');
  gender(g: 'f' | 'm') { return this.page.locator(`#who button[data-g="${g}"]`); }
  readonly lead1 = this.page.locator('.lead').first();

  readonly opened = this.page.locator('#cOpen');
  readonly total = this.page.locator('#cAll');
  readonly answered = this.page.locator('#cDone');
  readonly bars = this.page.locator('#bars button');
  readonly soon = this.page.locator('#soon');
  readonly soonText = this.page.locator('#soonT');

  readonly monthTabs = this.page.locator('#mtabs button');
  monthTab(m: number) { return this.page.locator(`#mtabs button[data-m="${m}"]`); }
  /** A locked month tab is aria-disabled but answers a click with a message. A forced click skips the hit check,
   *  so bring the tab to the middle first: on a small phone the stand panel covers the bottom of the screen. */
  async clickLockedMonth(m: number) {
    await this.monthTab(m).evaluate((b) => b.scrollIntoView({ block: 'center' }));
    await this.monthTab(m).click({ force: true });
  }
  readonly prev = this.page.locator('#prev');
  readonly next = this.page.locator('#next');
  readonly monthName = this.page.locator('#mName');
  readonly monthTheme = this.page.locator('#mTheme');
  readonly weekdays = this.page.locator('.wd span');

  readonly grid = this.page.locator('#grid');
  readonly doors = this.page.locator('#grid .door');
  /** The door for a date, e.g. door('2027-01-05'). */
  door(key: string): Locator { return this.page.locator(`#grid .door[data-k="${key}"]`); }
  readonly toast = this.page.locator('#toast');

  readonly veil = this.page.locator('#veil');
  readonly sheet = this.page.locator('#sheet');
  readonly sheetTitle = this.page.locator('#sht');
  readonly sheetFields = this.page.locator('#sheet [data-i]');
  readonly saveState = this.page.locator('#ss');
  readonly closeX = this.page.locator('#sheet button.x');
  readonly done = this.page.locator('#sheet button.done');

  readonly bookOpen = this.page.locator('#bOpen');
  readonly bookNote = this.page.locator('#bNote');
  readonly bookVeil = this.page.locator('#bveil');
  readonly bookClose = this.page.locator('#bClose');
  readonly bookEntries = this.page.locator('#ents');
  readonly bookChips = this.page.locator('#bChips button');

  readonly copyText = this.page.locator('#bCopy');
  readonly downloadMd = this.page.locator('#bDl');
  readonly takeMsg = this.page.locator('#bMsg');
  readonly backup = this.page.locator('#bBak');
  readonly importInput = this.page.locator('#fImp');
  readonly backupMsg = this.page.locator('#kMsg');
  readonly reminderTime = this.page.locator('#rTime');
  readonly reminder = this.page.locator('#bIcs');
  readonly reminderMsg = this.page.locator('#rMsg');

  readonly letterIntro = this.page.locator('#lTxt');
  readonly letterBox = this.page.locator('#lBox');
  readonly letterSelect = this.page.locator('#lSel');
  readonly letterPrompt = this.page.locator('#bPrompt');
  readonly letterText = this.page.locator('#lTa');
  readonly letterMsg = this.page.locator('#lMsg');
  readonly years = this.page.locator('#yrs');

  /** Open a door and wait for its sheet. */
  async openDoor(key: string) {
    await this.door(key).click();
    await this.page.locator('#veil.on').waitFor();
  }

  /** Type into the first free-text field of the open window (works for any window layout). */
  async answer(text: string) {
    const field = this.page.locator('#sheet textarea[data-i], #sheet input[type=text][data-i]').first();
    await field.fill(text);
    return field;
  }

  async closeSheet() {
    await this.done.click();
    await this.page.locator('#veil:not(.on)').waitFor({ state: 'attached' });
  }
}
