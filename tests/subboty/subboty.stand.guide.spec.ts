import { test, expect } from '../../src/fixtures/test';
import type { Page } from '@playwright/test';
import { readStorage } from '../../src/utils/storage';
import { axeViolations } from '../../src/utils/a11y';
import { horizontalOverflow, settle, smallTapTargets } from '../../src/utils/layout';
import { landedFlights, openStand, openStarted, T } from './helpers';

/**
 * «Как это работает»: a four-step guide (Взлёт, Багаж, Посадка, Табло). It opens by itself over the page on
 * a first visit until it is closed once (S.ui.how), and can be reopened from the cover and from the Board.
 */
const STEPS = {
  ru: { title: 'Как это работает', of: (n: number) => `${n} из 4`, steps: ['Взлёт', 'Багаж', 'Посадка', 'Табло'], next: 'Дальше', back: 'Назад', done: 'Понятно', close: 'Закрыть подсказку', note: 'Ответы хранятся только на этом устройстве' },
  en: { title: 'How it works', of: (n: number) => `${n} of 4`, steps: ['Take-off', 'Baggage', 'Landing', 'Board'], next: 'Next', back: 'Back', done: 'Got it', close: 'Close the guide', note: 'Answers are stored only on this device' },
} as const;

const seen = async (page: Page) => ((await readStorage<{ ui?: { how?: number } }>(page, 'subboty-2027', { stand: true }))?.ui?.how ?? 0) === 1;

test.describe('Офлайн-субботы · guide «Как это работает» @e2e', () => {
  test.use({ reducedMotion: 'reduce' });

  for (const lang of ['ru', 'en'] as const) {
    const L = STEPS[lang];

    test.describe(lang.toUpperCase(), () => {
      test('opens by itself on the first visit, as a modal dialog on step 1 of 4', async ({ page }) => {
        const s = await openStand(page, T.newYearsEve, { lang, guide: true });
        await expect(s.guideDialog).toBeVisible();
        await expect(s.guideDialog).toHaveAttribute('aria-modal', 'true');
        await expect(s.guideDialog).toHaveAccessibleName(L.title);
        await expect(s.guideCounter).toHaveText(`${L.title} · ${L.of(1)}`);
        await expect(s.guideStep).toHaveText(L.steps[0]);
        await expect(s.guideBack).toHaveCount(0);
        await expect(s.guideNext).toHaveText(L.next);
        await expect(s.guideClose).toHaveAccessibleName(L.close);
        await expect(page.locator('.sheet.how .howpic')).toHaveAttribute('aria-hidden', 'true');
      });

      test('walks through the four steps forwards and back', async ({ page }) => {
        const s = await openStand(page, T.newYearsEve, { lang, guide: true });
        for (let k = 0; k < 4; k++) {
          await expect(s.guideStep).toHaveText(L.steps[k]);
          await expect(s.guideCounter).toContainText(L.of(k + 1));
          await expect(page.locator('.sheet.how .dots i.on')).toHaveCount(k + 1);
          await expect(page.locator('.sheet.how .dots i')).toHaveCount(4);
          if (k < 3) await s.guideNext.click();
        }
        await expect(s.guideNext).toHaveText(L.done);
        await expect(page.locator('.sheet.how .note')).toContainText(L.note);
        await s.guideBack.click();
        await expect(s.guideStep).toHaveText(L.steps[2]);
        await expect(page.locator('.sheet.how .note')).toHaveCount(0);
      });

      test(`«${L.done}» on the last step closes it for good`, async ({ page }) => {
        const s = await openStand(page, T.newYearsEve, { lang, guide: true });
        for (let k = 0; k < 4; k++) await s.guideNext.click();
        await expect(s.guide).toHaveCount(0);
        expect(await seen(page)).toBe(true);
        await s.reload();
        await page.waitForTimeout(300);
        await expect(s.guide).toHaveCount(0);
      });
    });
  }

  for (const [how, close] of [
    ['×', async (p: Page) => p.locator('.sheet.how [data-hx]').click()],
    ['Escape', async (p: Page) => p.keyboard.press('Escape')],
    ['a tap outside the card', async (p: Page) => p.locator('.sheet.how').click({ position: { x: 4, y: 4 } })],
  ] as const) {
    test(`closes with ${how}, is remembered and stays closed after a reload`, async ({ page }) => {
      const s = await openStand(page, T.newYearsEve, { guide: true });
      await expect(s.guideDialog).toBeVisible();
      await close(page);
      await expect(s.guide).toHaveCount(0);
      expect(await seen(page)).toBe(true);
      await s.reload();
      await page.waitForTimeout(300);
      await expect(s.guide).toHaveCount(0);
    });
  }

  test('a tap inside the card does not close it', async ({ page }) => {
    const s = await openStand(page, T.newYearsEve, { guide: true });
    await page.locator('.sheet.how h2').click();
    await expect(s.guideDialog).toBeVisible();
    expect(await seen(page)).toBe(false);
  });

  test('the page underneath cannot be used while it is open', async ({ page }) => {
    const s = await openStand(page, T.newYearsEve, { guide: true });
    await expect(s.guideDialog).toBeVisible();
    // the start button sits under the overlay: a tap lands on the guide, not on the calendar
    const start = s.button(/Получить посадочный талон/);
    await start.click({ trial: true, timeout: 1500 }).then(() => { throw new Error('the start button was clickable under the guide'); }, () => undefined);
  });

  test('takes focus when it opens', async ({ page }) => {
    const s = await openStand(page, T.newYearsEve, { guide: true });
    await expect(s.guideDialog).toBeFocused();
  });

  test('opens from the cover link with the keyboard', async ({ page, browserName }) => {
    test.skip(browserName === 'webkit', 'Safari does not move focus to buttons with Tab by default');
    const s = await openStand(page, T.newYearsEve);
    await s.app.getByRole('button', { name: 'Как это работает' }).focus();
    await page.keyboard.press('Enter');
    await expect(s.guideDialog).toBeFocused();
  });

  // Fixed 8 Dec 2026: the page under the guide is inert, Tab and Shift+Tab go round inside, Escape closes
  // it and focus returns to the button that opened it.
  for (const key of ['Tab', 'Shift+Tab'] as const) {
    test(`${key} goes round inside the guide while it is open`, async ({ page, browserName }) => {
      test.skip(browserName === 'webkit', 'Safari does not move focus to buttons with Tab by default');
      const s = await openStand(page, T.newYearsEve, { guide: true });
      await expect(s.guideDialog).toBeFocused();
      for (let i = 0; i < 6; i++) {
        await page.keyboard.press(key);
        expect(await page.evaluate(() => !!document.activeElement?.closest('.sheet.how')), `after ${key} ×${i + 1}`).toBe(true);
      }
    });
  }

  test('the rest of the page is inert while the guide is open, and comes back after', async ({ page }) => {
    const s = await openStand(page, T.newYearsEve, { guide: true });
    await expect(s.guideDialog).toBeVisible();
    // rendered siblings only: scripts and the like (e.g. the visit counter Cloudflare adds in production) have nothing to
    // reach, nor has an element that is not drawn (the stand's «▴» button while the panel is shown, c8a3e43)
    const inert = () => page.evaluate(() => [...document.body.children].filter((c) => !c.contains(document.querySelector('.sheet.how')) && !['SCRIPT', 'STYLE', 'LINK', 'META', 'NOSCRIPT', 'TEMPLATE'].includes(c.tagName) && getComputedStyle(c).display !== 'none').map((c) => (c as HTMLElement).inert));
    expect((await inert()).every(Boolean)).toBe(true);
    await page.keyboard.press('Escape');
    await expect(s.guide).toHaveCount(0);
    expect((await inert()).some(Boolean)).toBe(false);
  });

  test('Escape still closes the guide after a few Tabs', async ({ page, browserName }) => {
    test.skip(browserName === 'webkit', 'Safari does not move focus to buttons with Tab by default');
    const s = await openStand(page, T.newYearsEve, { guide: true });
    for (let i = 0; i < 4; i++) await page.keyboard.press('Tab');
    await page.keyboard.press('Escape');
    await expect(s.guide).toHaveCount(0);
  });

  for (const how of ['Escape', '×', '«Понятно»'] as const) {
    test(`closing with ${how} returns focus to the button that opened it`, async ({ page }) => {
      const s = await openStand(page, T.newYearsEve);
      const link = s.app.locator('[data-act="how"]').first();
      await link.click();
      await expect(s.guideDialog).toBeVisible();
      if (how === 'Escape') await page.keyboard.press('Escape');
      else if (how === '×') await s.guideClose.click();
      else {
        for (let i = 0; i < 3; i++) await s.guideNext.click();
        await s.guideNext.click();
      }
      await expect(s.guide).toHaveCount(0);
      await expect(link).toBeFocused();
    });
  }

  test('reopened from the Board, closing returns focus to the Board button', async ({ page }) => {
    const s = await openStarted(page, T.firstSaturday);
    await s.tab('Табло').click();
    const btn = s.app.locator('[data-act="how"]').last();
    await btn.click();
    await expect(s.guideDialog).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(btn).toBeFocused();
  });

  test('reopens on step 1 from the cover link', async ({ page }) => {
    const s = await openStand(page, T.newYearsEve);
    await s.app.getByRole('button', { name: 'Как это работает' }).click();
    await expect(s.guideDialog).toBeVisible();
    await expect(s.guideStep).toHaveText('Взлёт');
    await s.guideClose.click();
    await expect(s.guide).toHaveCount(0);
  });

  test('reopens from the button in the backup block on the Board', async ({ page }) => {
    const s = await openStand(page, T.firstSunday, { state: landedFlights(1) });
    await s.tab('Табло').click();
    await s.app.locator('[data-act="how"]').filter({ hasText: 'Как это работает' }).click();
    await expect(s.guideDialog).toBeVisible();
    await expect(s.guideStep).toHaveText('Взлёт');
  });

  test('a reopened guide that is closed again does not come back', async ({ page }) => {
    const s = await openStand(page, T.newYearsEve);
    await s.app.getByRole('button', { name: 'Как это работает' }).click();
    await page.keyboard.press('Escape');
    await s.reload();
    await page.waitForTimeout(300);
    await expect(s.guide).toHaveCount(0);
  });

  test('also opens over a calendar that is already in use, until it is seen once', async ({ page }) => {
    const s = await openStand(page, T.firstSunday, { state: landedFlights(2), guide: true });
    await expect(s.guideDialog).toBeVisible();
  });

  test('does not appear after «Пример», but comes back after «Сначала»', async ({ page }) => {
    const s = await openStand(page, T.newYearsEve);
    await s.pressStand(s.demo);
    await page.waitForTimeout(300);
    await expect(s.guide).toHaveCount(0);
    await s.pressStand(s.reset);
    await expect(s.guideDialog).toBeVisible();
    await expect(s.guideStep).toHaveText('Взлёт');
  });

  test('switching language while it is closed keeps it closed', async ({ page }) => {
    const s = await openStand(page, T.newYearsEve);
    await s.langButton('en').click();
    await page.waitForTimeout(300);
    await expect(s.guide).toHaveCount(0);
  });

  test.describe('quality @a11y @ui', () => {
    test('no serious WCAG violations on any step', async ({ page }, testInfo) => {
      const s = await openStand(page, T.newYearsEve, { guide: true });
      for (let k = 0; k < 4; k++) {
        expect(await axeViolations(page, testInfo, { known: 'subboty', include: '.sheet.how' }), `step ${k + 1}`).toEqual([]);
        if (k < 3) await s.guideNext.click();
      }
    });

    test('fits the screen and its buttons are big enough to tap', async ({ page }) => {
      const s = await openStand(page, T.newYearsEve, { guide: true });
      for (let k = 0; k < 4; k++) {
        expect(await horizontalOverflow(page), `step ${k + 1}`).toEqual([]);
        const card = (await s.guideDialog.boundingBox())!;
        const vh = page.viewportSize()!.height;
        expect(card.y + card.height, `step ${k + 1} card bottom`).toBeLessThanOrEqual(vh + 1);
        if (k < 3) await s.guideNext.click();
      }
      expect(await smallTapTargets(page, '.sheet.how')).toEqual([]);
    });

    test('visual: step 1 @visual', async ({ page }) => {
      await openStand(page, T.newYearsEve, { guide: true });
      await settle(page);
      await expect(page).toHaveScreenshot('subboty-guide-step1.png');
    });
  });
});

/**
 * Sheets on a computer (site 69346f7, Dasha 10 Dec 2026): from 700 px wide and 560 px high «Как это работает» and the
 * other sheets open in the middle of the screen; on a phone they come up from the bottom as before. The board's
 * «Копия ответов и напоминание» card has a small red label for a heading, like «Бортовые журналы».
 */
test.describe('Офлайн-субботы · sheets in the middle on a computer, the settings label (69346f7) @ui', () => {
  test.use({ reducedMotion: 'reduce' });

  for (const [w, h, where] of [[1280, 800, 'middle'], [700, 560, 'middle'], [390, 844, 'bottom'], [1280, 540, 'bottom']] as const)
    test(`${w}×${h}: «Как это работает» opens at the ${where}`, async ({ page }) => {
      await page.setViewportSize({ width: w, height: h });
      const s = await openStand(page, T.newYearsEve, { guide: true });
      await expect(s.guide).toBeVisible();
      await expect.poll(async () => {
        const r = (await s.guide.boundingBox())!;
        return where === 'bottom' ? Math.abs(r.y + r.height - h) <= 1 : Math.abs(r.y + r.height / 2 - h / 2) <= 2;
      }, { message: `the sheet sits at the ${where}` }).toBe(true);
    });

  test('«Копия ответов и напоминание» is headed by a small red label, like the logbooks', async ({ page }) => {
    const s = await openStarted(page, T.firstSaturday);
    await s.tab('Табло').click();
    const lbl = s.app.locator('section.card.set > .lbl');
    await expect(lbl).toHaveText('Копия ответов и напоминание');
    const logs = s.app.locator('section .lbl', { hasText: 'Бортовые журналы' }).first();
    const look = (l: typeof lbl) => l.evaluate((e) => { const c = getComputedStyle(e); return [c.fontSize, c.color, c.textTransform, c.fontWeight]; });
    expect(await look(lbl)).toEqual(await look(logs));
    await expect(s.app.locator('section.card.set p').first()).toHaveCSS('font-size', '14px');
    await expect(s.app.locator('section.card.set button[data-act=ics]')).toHaveCSS('font-size', '15px');
  });
});

/**
 * Dasha's bug «Субботы 1» (stand 97c4692, 17 Dec 2026): on slide 3 of the guide the text on the window shade sits on the
 * shade's slats in English too — 16 px lines from a fixed top (49 px) instead of centred, so the two-line "How was the
 * flight?" no longer falls between the slats. Russian (three lines) looks as before.
 */
test.describe('Офлайн-субботы · guide slide 3: the shade text on the slats (97c4692) @ui', () => {
  test.use({ reducedMotion: 'reduce' });
  for (const lang of ['ru', 'en'] as const)
    test(`${lang.toUpperCase()}: 16 px lines, each line top 49 + 16·k px below the top of the shade`, async ({ page }) => {
      const s = await openStand(page, T.newYearsEve, { guide: true, lang });
      await expect(s.guideDialog).toBeVisible();
      for (let k = 0; k < 2; k++) await s.guideNext.click();
      await expect(s.guideCounter).toContainText(lang === 'ru' ? '3 из 4' : '3 of 4');
      const m = await page.locator('.sheet.how .howpic .shade .stext').first().evaluate((t) => {
        const shade = t.closest('.shade')!.getBoundingClientRect();
        const range = document.createRange();
        range.selectNodeContents(t);
        const tops = [...new Set([...range.getClientRects()].filter((r) => r.width > 0).map((r) => Math.round(r.top - shade.top)))];
        return { lh: getComputedStyle(t).lineHeight, tops };
      });
      expect(m.lh).toBe('16px');
      expect(m.tops.length, 'the text has lines').toBeGreaterThanOrEqual(lang === 'ru' ? 3 : 2);
      for (const [k, top] of m.tops.entries()) expect(Math.abs(top - (49 + 16 * k)), `line ${k + 1} at ${top} px`).toBeLessThanOrEqual(2);
    });
});
