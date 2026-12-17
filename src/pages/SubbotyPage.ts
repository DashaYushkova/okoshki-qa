import { expect, type Page } from '@playwright/test';
import { BasePage, type Lang } from './BasePage';

/** «Офлайн-субботы» — 52 offline Saturdays told as flights. Works for the real calendar and its stand. */
export class SubbotyPage extends BasePage {
  constructor(page: Page, readonly path: string) { super(page); }

  readonly app = this.page.locator('#app');
  readonly h1 = this.page.locator('#app h1');
  readonly home = this.page.locator('#app a.home');
  langButton(l: Lang) { return this.app.getByRole('group', { name: /Язык|Language/ }).getByRole('button', { name: l.toUpperCase(), exact: true }); }
  gender(g: 'f' | 'm') { return this.app.getByRole('group', { name: 'Обращение' }).getByRole('button', { name: g === 'f' ? 'Она' : 'Он', exact: true }); }

  readonly tabs = this.app.getByRole('tablist');
  tab(name: RegExp | string) { return this.app.getByRole('tab', { name }); }

  // Stand-only time panel (the stand's own clock starts on 31 December 2026, 20:00).
  readonly standNow = this.page.locator('#sbxNow');
  readonly plus3h = this.page.locator('#tHour');
  readonly plusDay = this.page.locator('#tDay');
  readonly toSaturday = this.page.locator('#tSat');
  readonly demo = this.page.locator('#tDemo');
  readonly reset = this.page.locator('#tReset');
  /**
   * Press a button of the stand's test panel. The panel is test tooling, not the calendar: after the demo the
   * stacked boarding passes sit above it on some phones (see docs/FINDINGS.md, stand notes), so the click is
   * dispatched on the button itself once it is visible.
   */
  async pressStand(l: import('@playwright/test').Locator) {
    await l.waitFor({ state: 'visible' });
    await l.dispatchEvent('click');
  }

  button(name: string | RegExp, exact = true) { return this.app.getByRole('button', { name, exact }); }
  /**
   * A take-off or landing time on the pass, by its name («Взлёт: 10:00», «Посадка: —»). Until 825cb89 (stand, 17 Dec
   * 2026; production until its next release) it is a button that opens the time field; since then the time field itself,
   * invisible over the time text, carries that name.
   */
  passTime(name: string) { return this.button(name).or(this.app.locator(`input[type=time][data-time][aria-label="${name}"]`)); }
  /** Get the pass ready to change a time: press its button where there is one (before 825cb89); the field is there anyway after it. */
  async editTime(name: string) {
    await expect(this.passTime(name)).toBeVisible();
    const b = this.button(name);
    if (await b.count()) await b.click();
  }

  // «Как это работает»: a four-step guide that opens by itself until it is closed once (S.ui.how).
  readonly guide = this.page.locator('.sheet.how');
  readonly guideDialog = this.page.getByRole('dialog', { name: /Как это работает|How it works/ });
  readonly guideClose = this.page.locator('.sheet.how [data-hx]');
  readonly guideNext = this.page.locator('.sheet.how .nav [data-hk]').last();
  readonly guideBack = this.page.locator('.sheet.how .nav .ghost[data-hk]');
  readonly guideStep = this.page.locator('.sheet.how h2');
  readonly guideCounter = this.page.locator('.sheet.how .howtop span');

  /** Close the guide if it opens (it does on a first visit); returns whether it was there. */
  async closeGuide(): Promise<boolean> {
    try {
      await this.guide.waitFor({ state: 'visible', timeout: 2500 });
    } catch {
      return false;
    }
    await this.guideClose.click();
    await this.guide.waitFor({ state: 'detached' });
    return true;
  }

  /** A value on the boarding pass, by its small caption: passValue('Без сети') → "6 ч 00". */
  passValue(caption: string) {
    return this.app.locator('.pass .fld').filter({ has: this.page.locator('small', { hasText: new RegExp(`^${caption}$`) }) }).locator('b, button, input').first();
  }

  async start() {
    await this.button(/Получить посадочный талон|Get your boarding pass/).click();
  }

  /** Advance the stand's clock by whole hours (persisted in the stand's own storage key). */
  async addHours(h: number) {
    while (h >= 24) { await this.plusDay.click(); h -= 24; }
    while (h >= 3) { await this.plus3h.click(); h -= 3; }
  }
}
