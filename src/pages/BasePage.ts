import type { Locator, Page } from '@playwright/test';
import { fontsAndFrames } from '../utils/layout';

export type Lang = 'ru' | 'en';

export abstract class BasePage {
  constructor(readonly page: Page) {}
  abstract readonly path: string;

  /** Open the page, optionally with ?lang=…, and wait until fonts and layout have settled. */
  async open(o: { lang?: Lang; query?: string } = {}) {
    const q = new URLSearchParams(o.query ?? '');
    if (o.lang) q.set('lang', o.lang);
    const qs = q.toString();
    const url = this.path + (qs ? (this.path.includes('?') ? '&' : '?') + qs : '');
    const res = await this.page.goto(url, { waitUntil: 'load' });
    await fontsAndFrames(this.page);
    return res;
  }

  async reload() {
    await this.page.reload({ waitUntil: 'load' });
    await fontsAndFrames(this.page);
  }

  htmlLang() {
    return this.page.locator('html').getAttribute('lang');
  }

  /** Visible text of the whole page (used for language-leak checks). */
  visibleText(root: Locator = this.page.locator('body')) {
    return root.innerText();
  }
}
