import type { Page } from '@playwright/test';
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

  button(name: string | RegExp, exact = true) { return this.app.getByRole('button', { name, exact }); }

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
