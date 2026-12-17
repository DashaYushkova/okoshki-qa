import { test, expect } from '../../src/fixtures/test';
import { BASE_URL } from '../../src/config/env';
import { DECLARED_ANALYTICS } from '../../src/data/known-issues';
import { captureDownload } from '../../src/utils/files';
import { horizontalOverflow } from '../../src/utils/layout';
import { day, habit, noonOf, openAt, startHabit } from './helpers';
import { timeBox } from '../../src/utils/time-field';

/**
 * Smaller things of «Одна привычка» (stand) with no test of their own until now: the wording from the proofreading
 * (809a919), the hint under «Ещё 25 окон» (1b4278d), the reminder time field (3b4a03a), the top line of the start
 * screen (ef7652c) and what the page sends anywhere. Windows 1–3 hold Dasha's draft texts: nothing here reads them.
 */
test.use({ reducedMotion: 'reduce' });
const done25 = () => habit(Array(25).fill('d'), { start: day(1, 1), design: 'crystal' });

test.describe('Одна привычка · wording @i18n', () => {
  const HONEST = {
    ru: 'Честно о сроках: чтобы привычка стала автоматической, нужно в среднем около двух месяцев, кому-то меньше, кому-то больше. Поэтому 25 шагов — сильный старт, а не финиш.',
    en: 'An honest note on timing: it takes about two months on average for a habit to become automatic, less for some people and more for others. So 25 steps are a strong start, not the finish line.',
  };
  const FIN = {
    ru: 'Это сильный старт. Чтобы привычка стала автоматической, ей нужно ещё около месяца, так что не останавливайся.',
    en: 'That’s a strong start. Your habit needs about another month to become automatic, so don’t stop now.',
  };
  const REM = {
    ru: 'Напоминание в календарь телефона: каждое утро 30 дней, чтобы не забывать про свой шаг. Если шаги займут больше, скачай его ещё раз.',
    en: 'A reminder in your phone’s calendar every morning for 30 days, so you don’t forget your step. If your steps take longer, just download it again.',
  };
  const AGAIN = {
    ru: ['Ещё 25 шагов с этой же привычкой', 'Привычке обычно нужно около двух месяцев, так что второй круг — хорошая идея.'],
    en: ['Another 25 steps with the same habit', 'A habit usually takes about two months, so a second round makes sense.'],
  };
  const norm = (s: string | null) => (s ?? '').replace(/\u00a0/g, ' ').trim();

  for (const lang of ['ru', 'en'] as const) {
    test(`${lang.toUpperCase()}: «Честно о сроках» on the start screen and before the start`, async ({ page }) => {
      await openAt(page, noonOf(day(1, 5)), { lang });
      expect(norm(await page.locator('.honest').last().textContent())).toBe(HONEST[lang]);
      await openAt(page, '2026-12-15T12:00', { lang });
      expect(norm(await page.locator('.honest').last().textContent())).toBe(HONEST[lang]);
    });

    test(`${lang.toUpperCase()}: the final screen says the habit needs about another month`, async ({ page }) => {
      await openAt(page, noonOf(day(1, 26)), { lang, state: { h: done25() } });
      expect(norm(await page.locator('.stats + p.p').textContent())).toBe(FIN[lang]);
    });

    test(`${lang.toUpperCase()}: the reminder says what it is for`, async ({ page }) => {
      await openAt(page, noonOf(day(1, 3)), { lang, state: { h: habit(['d', 'd'], { start: day(1, 1) }) } });
      expect(norm(await page.locator('p.p:has(+ .row #remT)').textContent())).toBe(REM[lang]);
    });

    test(`${lang.toUpperCase()}: «${AGAIN[lang][0]}» has its hint right under it (1b4278d)`, async ({ page }) => {
      await openAt(page, noonOf(day(1, 26)), { lang, state: { h: done25() } });
      const again = page.locator('[data-act=again]');
      await expect(again).toHaveText(AGAIN[lang][0]);
      const hint = page.locator('.row.picks:has([data-act=again]) + p.hint');
      expect(norm(await hint.textContent())).toBe(AGAIN[lang][1]);
      const [a, h] = await Promise.all([again.boundingBox(), hint.boundingBox()]);
      expect(h!.y, 'under the button').toBeGreaterThanOrEqual(a!.y + a!.height);
      expect(h!.y - (a!.y + a!.height), 'right under it').toBeLessThan(16);
    });
  }
});

/** Window 12 has a long sample task on purpose (a44876a): it wraps inside the card and pushes the rest down. */
test.describe('Одна привычка · a long task wraps @ui', () => {
  for (const lang of ['ru', 'en'] as const)
    for (const w of [320, 390])
      test(`${lang.toUpperCase()} at ${w} px: window 12`, async ({ page }) => {
        await page.setViewportSize({ width: w, height: 800 });
        await openAt(page, noonOf(day(1, 12)), { lang, state: { h: habit(Array(11).fill('d'), { start: day(1, 1) }) } });
        await expect(page.locator('#wK')).toContainText('12');
        const m = await page.evaluate(() => {
          const task = document.querySelector('.task')!, card = task.closest('.card, section')!, marks = document.querySelector('.marks')!;
          const r = document.createRange(); r.selectNodeContents(task);
          const t = task.getBoundingClientRect(), c = card.getBoundingClientRect(), k = marks.getBoundingClientRect();
          return { lines: new Set([...r.getClientRects()].map((x) => Math.round(x.top))).size, inside: t.left >= c.left && t.right <= c.right, above: t.bottom <= k.top };
        });
        expect(m.lines, 'the task runs over several lines').toBeGreaterThanOrEqual(4);
        expect(m.inside, 'inside its card').toBe(true);
        expect(m.above, 'the check-in buttons come after it').toBe(true);
        expect(await horizontalOverflow(page)).toEqual([]);
      });
});

/** The reminder time since 825cb89 (stand, 17 Dec 2026): a framed 44 px box fitted to the time, the time in the middle
 * (it was a 44 px field with a 42 px line, 3b4a03a; Dasha: «криво время», «08:00 AM» sat low on an iPhone). */
test.describe('Одна привычка · the reminder time field @ui', () => {
  for (const w of [320, 390, 768])
    test(`${w} px: a framed 44 px box as wide as the time, the time in the middle; the field invisible over it`, async ({ page }) => {
      await page.setViewportSize({ width: w, height: 800 });
      await openAt(page, noonOf(day(1, 3)), { state: { h: habit(['d', 'd'], { start: day(1, 1) }) } });
      await expect(page.locator('#remT')).toHaveValue('08:00');
      const b = await timeBox(page.locator('#remT'));
      expect(b.wrapped).toBe(true);
      expect(b.shown).toBe('08:00');
      expect(b.input).toEqual({ opacity: '0', position: 'absolute', covers: true });
      expect(Math.round(b.box.height)).toBe(44);
      expect(b.box.borderTop).toBe('solid');
      expect(b.box.width).toBeGreaterThanOrEqual(b.text.width + b.box.paddingLeft + b.box.paddingRight);
      expect(b.box.width).toBeLessThan(100);
      expect(Math.abs(b.text.left - b.text.right)).toBeLessThanOrEqual(2);
      expect(Math.abs(b.text.top - b.text.bottom)).toBeLessThanOrEqual(2);
    });
});

/** The top line of the start screen and of «Откроется 1 января» (ef7652c): inside the card, 14 px, RU / EN 13 px, 14 px above the heading. */
test.describe('Одна привычка · the top line of the start screen @ui', () => {
  for (const [screen, iso] of [['start', noonOf(day(1, 5))], ['before the start', '2026-12-15T12:00']] as const)
    for (const w of [390, 1280])
      test(`${screen}, ${w} px`, async ({ page }) => {
        await page.setViewportSize({ width: w, height: 900 });
        await openAt(page, iso);
        const m = await page.evaluate(() => {
          const card = document.querySelector('.card')!, top = card.querySelector('.top')!, h1 = card.querySelector('h1')!;
          const c = card.getBoundingClientRect(), t = top.getBoundingClientRect(), h = h1.getBoundingClientRect();
          return {
            inCard: t.top >= c.top && t.bottom <= c.bottom && t.left >= c.left && t.right <= c.right,
            link: getComputedStyle(top.querySelector('a')!).fontSize,
            langs: [...top.querySelectorAll('[data-lang]')].map((b) => getComputedStyle(b).fontSize),
            gap: Math.round(h.top - t.bottom),
          };
        });
        expect(m).toEqual({ inCard: true, link: '14px', langs: ['13px', '13px'], gap: 14 });
      });
});

/** Nothing leaves the device: the page asks no other site for anything and sends nothing, whatever the visitor does. */
test.describe('Одна привычка · privacy @privacy', () => {
  test('start, check in, the guide, the answer field, a backup and a reminder: no other host, no data sent', async ({ page, network }) => {
    const p = await openAt(page, noonOf(day(1, 1)));
    await startHabit(p, { name: 'тайная привычка', mini: 'чуть-чуть', design: 'camellia' });
    await p.mark('d').click();
    await p.goTo(noonOf(day(1, 2)));
    await page.locator('#ans').fill('мой ответ');
    await p.mark('m').click();
    await page.locator('[data-act=how]').first().click();
    await page.keyboard.press('Escape');
    await captureDownload(page, () => page.locator('[data-act=bak]').click());
    await captureDownload(page, () => page.locator('[data-act=rem]').click());
    const own = new URL(BASE_URL).hostname;
    expect(network.foreignHosts([own], DECLARED_ANALYTICS.cloudflare.hosts), 'other hosts').toEqual([]);
    expect(network.outgoingWrites().map((r) => `${r.method()} ${r.url()}`), 'data sent').toEqual([]);
    expect(network.requests.map((r) => r.url()).filter((u) => /тайная|%D1%82%D0%B0%D0%B9|мой%20ответ|%D0%BC%D0%BE%D0%B9/i.test(u)), 'what the visitor wrote in a URL').toEqual([]);
  });
});
