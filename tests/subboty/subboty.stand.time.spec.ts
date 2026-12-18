import { test, expect } from '../../src/fixtures/test';
import { timeBox } from '../../src/utils/time-field';
import { openStand, openStarted, T } from './helpers';

/**
 * Time fields since 825cb89 (stand, 17 Dec 2026, Dasha «Да, все отлично», 21:36): the time is shown as text (span.ttv) in
 * the device's format, the browser's own time field lies invisible over it. The reminder is a framed box fitted to the
 * time (at least 48 px high in «Офлайн-субботы»); on the live boarding pass the time is text with a dashed line, with no
 * button step before it (the .tb button of before is gone). The projects run in ru-RU, so the times are 24-hour.
 */
test.describe('Офлайн-субботы · time fields (825cb89) @ui', () => {
  test('the reminder on the Board: a framed box at least 48 px high, as wide as the time, the time in the middle', async ({ page }) => {
    const s = await openStarted(page, T.secondSaturday);
    await s.tab('Табло').click();
    const input = page.locator('#remT');
    await expect(input).toBeAttached();
    const b = await timeBox(input);
    expect(b.wrapped).toBe(true);
    expect(b.shown).toBe(await input.inputValue());
    expect(b.input).toEqual({ opacity: '0', position: 'absolute', covers: true });
    expect(b.box.height).toBeGreaterThanOrEqual(47.5);
    expect(b.box.borderTop, 'framed').toBe('solid');
    expect(b.box.width).toBeGreaterThanOrEqual(b.text.width + b.box.paddingLeft + b.box.paddingRight);
    expect(b.box.width).toBeLessThan(110);
    expect(Math.abs(b.text.left - b.text.right), 'centred across').toBeLessThanOrEqual(2);
    expect(Math.abs(b.text.top - b.text.bottom), 'centred top to bottom').toBeLessThanOrEqual(2);
    await input.fill('19:45');
    await expect(page.locator('.tt:has(#remT) .ttv')).toHaveText('19:45');
  });

  test('the live pass: take-off right away as text with a dashed line, no frame; a new time saves and shows', async ({ page }) => {
    const s = await openStarted(page, T.firstSaturday);
    await s.button('Взлёт').click();
    const t1 = s.app.locator('input[type=time][data-time="t1"]');
    await expect(t1, 'the field is there right away, no button step').toBeAttached();
    await expect(s.app.locator('.tb')).toHaveCount(0);
    const b = await timeBox(t1);
    expect(b.wrapped).toBe(true);
    expect(b.shown).toBe('10:00');
    expect(b.shownHidden).toBe('true');
    expect(b.input).toEqual({ opacity: '0', position: 'absolute', covers: true });
    expect(b.box.borderTop, 'no frame').toBe('none');
    expect(b.box.borderBottom, 'a dashed line under the time').toBe('dashed');
    await expect(t1).toHaveAccessibleName('Взлёт: 10:00');
    await t1.fill('08:30');
    await expect(s.passTime('Взлёт: 08:30')).toBeVisible();
    await expect(s.app.locator('.tt:has(input[data-time="t1"]) .ttv')).toHaveText('08:30');
    await expect(s.app).toContainText('В полёте 1 ч 30 мин');
  });

  test('an empty landing shows «—»', async ({ page }) => {
    const s = await openStarted(page, T.firstSaturday);
    await s.button('Взлёт').click();
    const t2 = s.app.locator('input[type=time][data-time="t2"]');
    if (await t2.count()) await expect(s.app.locator('.tt:has(input[data-time="t2"]) .ttv')).toHaveText('—');
    else await expect(s.passValue('Посадка')).toHaveText('—');
  });

  for (const lang of ['ru', 'en'] as const)
    test(`${lang.toUpperCase()}: «15 мест» / "15 items" on the pass fits its column`, async ({ page }) => {
      const list = Array.from({ length: 15 }, (_, k) => ({ id: `b${k}`, text: `вещь ${k + 1}`, sat: 0, t: 0, done: false }));
      const s = await openStand(page, T.firstSaturday, { lang, state: { started: true, first: 0, e: { 0: { t1: 600 } }, list, tab: 'sat', step: -1, view: null, ui: { how: 1 } } });
      const v = s.passValue(lang === 'ru' ? 'Багаж' : 'Baggage');
      await expect(v).toHaveText(lang === 'ru' ? '15 мест' : '15 items');
      const fit = await v.evaluate((b) => {
        const f = b.closest('.fld')!.getBoundingClientRect(), r = b.getBoundingClientRect();
        const pass = b.closest('.main, .pass')?.getBoundingClientRect() ?? f;
        return { past: Math.round((r.right - f.right) * 10) / 10, before: Math.round((f.left - r.left) * 10) / 10, column: Math.round(f.width), text: Math.round(r.width), pastPass: Math.round((r.right - pass.right) * 10) / 10, oneLine: b.getClientRects().length === 1 };
      });
      expect(fit.oneLine, 'one line').toBe(true);
      expect(fit.past, `the text (${fit.text} px) goes ${fit.past} px past its column (${fit.column} px); ${fit.pastPass} px past the pass`).toBeLessThanOrEqual(0.5);
      expect(fit.before).toBeLessThanOrEqual(0.5);
    });
});
